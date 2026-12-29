import math
import os
import re
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from functools import wraps

import mysql.connector
from dotenv import load_dotenv
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from flask_jwt_extended import (
    JWTManager,
    create_access_token,
    get_jwt,
    get_jwt_identity,
    jwt_required,
)
from PIL import Image, UnidentifiedImageError
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename

load_dotenv()

from ai_service import DEPTS, Classifier  # noqa: E402
from db import db, db_backend  # noqa: E402

VALID_STATUSES = ('Submitted', 'Verified', 'Assigned', 'In Progress', 'Resolved', 'Rejected')
VALID_AI_MODES = {'trained', 'unavailable'}
ALLOWED_DEPARTMENTS = set(DEPTS.values()) | {'General Maintenance'}
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'webp'}

app = Flask(__name__)
app.config['JWT_SECRET_KEY'] = os.getenv('SECRET_KEY', 'dev-only-change-me')
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(hours=int(os.getenv('JWT_EXPIRES_HOURS', '24')))
app.config['MAX_CONTENT_LENGTH'] = 8 * 1024 * 1024

frontend_origins = [
    origin.strip()
    for origin in os.getenv('FRONTEND_ORIGINS', os.getenv('FRONTEND_ORIGIN', '')).split(',')
    if origin.strip()
]
frontend_origins.extend([
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'https://localhost:5173',
    'https://127.0.0.1:5173',
    'http://localhost:8080',
    'http://127.0.0.1:8080',
    'https://localhost:8080',
    'https://127.0.0.1:8080',
])
lan_frontend_origin = re.compile(
    r'^https?://(?:'
    r'10\.\d{1,3}\.\d{1,3}\.\d{1,3}|'
    r'192\.168\.\d{1,3}\.\d{1,3}|'
    r'172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}'
    r'):(?:5173|8080)$'
)
CORS(app, origins=frontend_origins + [lan_frontend_origin])
jwt = JWTManager(app)


@jwt.token_in_blocklist_loader
def is_token_revoked(_jwt_header, jwt_payload):
    jti = jwt_payload.get('jti')
    if not jti:
        return True
    connection = db()
    cursor = connection.cursor()
    try:
        cursor.execute('SELECT 1 FROM revoked_tokens WHERE jti=%s', (jti,))
        return cursor.fetchone() is not None
    finally:
        cursor.close()
        connection.close()


@jwt.revoked_token_loader
def revoked_token_response(_jwt_header, _jwt_payload):
    return jsonify(error='Token has been destroyed on logout. Please sign in again.'), 401


@jwt.expired_token_loader
def expired_token_response(_jwt_header, _jwt_payload):
    return jsonify(error='Token has expired. Please sign in again.'), 401


@jwt.unauthorized_loader
def missing_token_response(reason):
    return jsonify(error=reason or 'Authorization token required'), 401

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), os.getenv('UPLOAD_FOLDER', 'uploads'))
os.makedirs(UPLOAD_DIR, exist_ok=True)
ai = Classifier(
    os.path.join(os.path.dirname(__file__), os.getenv('MODEL_PATH', 'saved_model/civic_cnn.keras'))
)


def current_user():
    identity = get_jwt_identity()
    if isinstance(identity, dict):
        return identity
    return {'id': int(identity), 'role': get_jwt().get('role')}


def serialize_timestamps(record, keys=('created_at', 'updated_at')):
    for key in keys:
        if record.get(key) and hasattr(record[key], 'isoformat'):
            record[key] = record[key].isoformat()
    return record


@app.errorhandler(mysql.connector.Error)
@app.errorhandler(sqlite3.Error)
def database_error(error):
    app.logger.error('Database request failed: %s', error)
    backend_name = 'SQLite' if db_backend() == 'sqlite' else 'MySQL'
    return (
        jsonify(error=f'Database unavailable. Check the {backend_name} settings in backend/.env.'),
        503,
    )


def admin_required(fn):
    @wraps(fn)
    @jwt_required()
    def wrapped(*args, **kwargs):
        if current_user()['role'] != 'admin':
            return jsonify(error='Admin only'), 403
        return fn(*args, **kwargs)

    return wrapped


def save_image(uploaded_file):
    if not uploaded_file or not uploaded_file.filename:
        return None
    if '.' not in uploaded_file.filename:
        raise ValueError('Use PNG, JPG or WEBP')
    extension = uploaded_file.filename.rsplit('.', 1)[1].lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise ValueError('Use PNG, JPG or WEBP')

    try:
        uploaded_file.stream.seek(0)
        with Image.open(uploaded_file.stream) as image:
            image.verify()
        uploaded_file.stream.seek(0)
    except (UnidentifiedImageError, OSError, SyntaxError, Image.DecompressionBombError) as error:
        raise ValueError('The selected file is not a valid image') from error

    cleaned = secure_filename(uploaded_file.filename)
    if not cleaned or '.' not in cleaned:
        cleaned = f'upload.{extension}'
    filename = f'{uuid.uuid4().hex}_{cleaned}'
    uploaded_file.save(os.path.join(UPLOAD_DIR, filename))
    return filename


def coordinate_value(value, label, minimum, maximum):
    if value is None or value.strip() == '':
        return None
    try:
        number = float(value)
    except ValueError as error:
        raise ValueError(f'{label} must be a number') from error
    if not math.isfinite(number) or not minimum <= number <= maximum:
        raise ValueError(f'{label} is outside the valid range')
    return number


def parse_confidence(value):
    if value is None or str(value).strip() == '':
        return None
    try:
        score = float(value)
    except ValueError as error:
        raise ValueError('Confidence must be a number between 0 and 1') from error
    if not math.isfinite(score) or not 0.0 <= score <= 1.0:
        raise ValueError('Confidence must be a number between 0 and 1')
    return score


@app.get('/')
def index():
    return jsonify(
        service='CivicPulse API',
        status='ok',
        health='/api/health',
        ai_status='/api/ai/status',
    )


@app.get('/api/health')
def health():
    return jsonify(status='ok')


@app.get('/api/ai/status')
def ai_status():
    return jsonify(
        ready=ai.model is not None,
        mode='trained' if ai.model else 'unavailable',
        message=ai.message,
    )


@app.post('/api/auth/register')
def register():
    data = request.get_json() or {}
    full_name = (data.get('full_name') or '').strip()
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''
    if not full_name or not email or len(password) < 8:
        return jsonify(error='Name, email and password of at least 8 characters are required'), 400

    connection = db()
    cursor = connection.cursor()
    try:
        cursor.execute(
            'INSERT INTO users(full_name,email,mobile,password_hash) VALUES(%s,%s,%s,%s)',
            (full_name, email, data.get('mobile'), generate_password_hash(password)),
        )
        connection.commit()
    except (mysql.connector.IntegrityError, sqlite3.IntegrityError):
        connection.rollback()
        return jsonify(error='Email may already exist'), 409
    finally:
        cursor.close()
        connection.close()

    return jsonify(message='Registered'), 201


@app.post('/api/auth/login')
def login():
    data = request.get_json() or {}
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''

    connection = db()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute(
            'SELECT id,full_name,email,mobile,password_hash,role FROM users WHERE email=%s',
            (email,),
        )
        user_row = cursor.fetchone()
    finally:
        cursor.close()
        connection.close()

    if not user_row or not check_password_hash(user_row['password_hash'], password):
        return jsonify(error='Invalid credentials'), 401

    token = create_access_token(
        identity=str(user_row['id']),
        additional_claims={'role': user_row['role']},
    )
    user_row.pop('password_hash')
    return jsonify(access_token=token, user=user_row)


@app.post('/api/auth/logout')
@jwt_required()
def logout():
    payload = get_jwt()
    jti = payload['jti']
    exp_ts = payload.get('exp')
    expires_at = (
        datetime.fromtimestamp(exp_ts, tz=timezone.utc).strftime('%Y-%m-%d %H:%M:%S')
        if exp_ts
        else None
    )
    now_str = datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S')
    insert_sql = (
        'INSERT OR IGNORE INTO revoked_tokens(jti,user_id,expires_at) VALUES(%s,%s,%s)'
        if db_backend() == 'sqlite'
        else 'INSERT IGNORE INTO revoked_tokens(jti,user_id,expires_at) VALUES(%s,%s,%s)'
    )

    connection = db()
    cursor = connection.cursor()
    try:
        cursor.execute('DELETE FROM revoked_tokens WHERE expires_at IS NOT NULL AND expires_at < %s', (now_str,))
        cursor.execute(insert_sql, (jti, current_user()['id'], expires_at))
        connection.commit()
    finally:
        cursor.close()
        connection.close()

    return jsonify(message='Logged out and token destroyed')


@app.get('/api/auth/me')
@jwt_required()
def me():
    connection = db()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute(
            'SELECT id,full_name,email,mobile,role FROM users WHERE id=%s',
            (current_user()['id'],),
        )
        row = cursor.fetchone()
    finally:
        cursor.close()
        connection.close()
    return jsonify(row or {})


@app.get('/api/departments')
def departments():
    connection = db()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute('SELECT * FROM departments')
        rows = cursor.fetchall()
    finally:
        cursor.close()
        connection.close()
    return jsonify(rows)


@app.post('/api/ai/predict')
@jwt_required()
def predict():
    if ai.model is None:
        return jsonify(error=ai.message), 503
    try:
        name = save_image(request.files.get('image'))
    except ValueError as error:
        return jsonify(error=str(error)), 400
    if not name:
        return jsonify(error='Image required'), 400

    path = os.path.join(UPLOAD_DIR, name)
    try:
        result = ai.predict(path)
    except (UnidentifiedImageError, OSError):
        return jsonify(error='The selected file is not a valid image'), 400
    finally:
        if os.path.exists(path):
            os.remove(path)
    return jsonify(result)


@app.post('/api/complaints')
@jwt_required()
def create_complaint():
    data = request.form
    title = (data.get('title') or '').strip()
    category = (data.get('category') or '').strip()
    if not title or not category:
        return jsonify(error='Title and category required'), 400

    try:
        latitude = coordinate_value(data.get('latitude'), 'Latitude', -90, 90)
        longitude = coordinate_value(data.get('longitude'), 'Longitude', -180, 180)
        confidence = parse_confidence(data.get('confidence'))
    except ValueError as error:
        return jsonify(error=str(error)), 400

    if (latitude is None) != (longitude is None):
        return jsonify(error='Enter both latitude and longitude, or leave both empty'), 400

    ai_mode = data.get('ai_mode', 'unavailable')
    if ai_mode not in VALID_AI_MODES:
        ai_mode = 'unavailable'
    if ai_mode == 'unavailable':
        confidence = None

    try:
        image = save_image(request.files.get('image'))
    except ValueError as error:
        return jsonify(error=str(error)), 400

    requested_dept = (data.get('department') or '').strip()
    department = (
        requested_dept
        if requested_dept in ALLOWED_DEPARTMENTS
        else DEPTS.get(category, 'General Maintenance')
    )

    user_id = current_user()['id']
    code = f'CIV-{uuid.uuid4().hex[:10].upper()}'

    connection = db()
    cursor = connection.cursor()
    try:
        cursor.execute('SELECT id FROM departments WHERE name=%s', (department,))
        department_row = cursor.fetchone()
        cursor.execute(
            'INSERT INTO complaints('
            'complaint_code,user_id,title,description,category,image_path,'
            'latitude,longitude,address,confidence,ai_mode,department_id'
            ') VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)',
            (
                code,
                user_id,
                title,
                data.get('description'),
                category,
                image,
                latitude,
                longitude,
                data.get('address'),
                confidence,
                ai_mode,
                department_row[0] if department_row else None,
            ),
        )
        complaint_id = cursor.lastrowid
        cursor.execute(
            "INSERT INTO complaint_status_history(complaint_id,changed_by,new_status,remarks) "
            "VALUES(%s,%s,'Submitted','Complaint submitted')",
            (complaint_id, user_id),
        )
        connection.commit()
    finally:
        cursor.close()
        connection.close()

    return jsonify(message='Submitted', complaint_code=code), 201


def get_complaints(where='', params=(), include_archived=False):
    if not include_archived:
        where += ' AND c.is_archived=0' if where else 'WHERE c.is_archived=0'

    connection = db()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute(
            'SELECT c.*,u.full_name,d.name department_name '
            'FROM complaints c '
            'JOIN users u ON u.id=c.user_id '
            'LEFT JOIN departments d ON d.id=c.department_id '
            f'{where} ORDER BY c.created_at DESC',
            params,
        )
        rows = cursor.fetchall()
    finally:
        cursor.close()
        connection.close()

    for row in rows:
        row['image_url'] = f"/uploads/{row['image_path']}" if row['image_path'] else None
        serialize_timestamps(row)
    return rows


@app.get('/api/complaints')
@jwt_required()
def list_complaints():
    user = current_user()
    is_admin = user['role'] == 'admin'
    include_archived = is_admin and request.args.get('include_archived') == 'true'
    show_all = is_admin or request.args.get('all') == 'true'
    if show_all:
        return jsonify(get_complaints(include_archived=include_archived))
    return jsonify(get_complaints('WHERE c.user_id=%s', (user['id'],)))


@app.patch('/api/admin/complaints/<code>')
@admin_required
def update_complaint(code):
    data = request.get_json() or {}
    new_status = data.get('status')
    if new_status not in VALID_STATUSES:
        return jsonify(error='Invalid status'), 400

    has_remarks = 'remarks' in data
    remarks = data.get('remarks')

    connection = db()
    cursor = connection.cursor()
    try:
        cursor.execute(
            'SELECT id,status,user_id FROM complaints WHERE complaint_code=%s',
            (code,),
        )
        row = cursor.fetchone()
        if not row:
            return jsonify(error='Not found'), 404

        complaint_id, old_status, owner_id = row
        if has_remarks:
            cursor.execute(
                'UPDATE complaints SET status=%s,resolution_remarks=%s,'
                'updated_at=CURRENT_TIMESTAMP WHERE id=%s',
                (new_status, remarks, complaint_id),
            )
        else:
            cursor.execute(
                'UPDATE complaints SET status=%s,updated_at=CURRENT_TIMESTAMP WHERE id=%s',
                (new_status, complaint_id),
            )
        cursor.execute(
            'INSERT INTO complaint_status_history(complaint_id,changed_by,old_status,new_status,remarks) '
            'VALUES(%s,%s,%s,%s,%s)',
            (complaint_id, current_user()['id'], old_status, new_status, remarks),
        )
        cursor.execute(
            'INSERT INTO notifications(user_id,complaint_id,message) VALUES(%s,%s,%s)',
            (owner_id, complaint_id, f'Complaint {code} updated to {new_status}'),
        )
        connection.commit()
    finally:
        cursor.close()
        connection.close()

    return jsonify(message='Updated')


def set_complaint_archived(code, archived):
    connection = db()
    cursor = connection.cursor()
    try:
        cursor.execute('SELECT id FROM complaints WHERE complaint_code=%s', (code,))
        row = cursor.fetchone()
        if not row:
            return jsonify(error='Not found'), 404
        cursor.execute(
            'UPDATE complaints SET is_archived=%s,updated_at=CURRENT_TIMESTAMP WHERE id=%s',
            (1 if archived else 0, row[0]),
        )
        connection.commit()
    finally:
        cursor.close()
        connection.close()
    return jsonify(message='Report archived' if archived else 'Report restored')


@app.delete('/api/admin/complaints/<code>')
@admin_required
def archive_complaint(code):
    return set_complaint_archived(code, True)


@app.post('/api/admin/complaints/<code>/restore')
@admin_required
def restore_complaint(code):
    return set_complaint_archived(code, False)


@app.get('/api/analytics')
@jwt_required()
def analytics():
    connection = db()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute(
            "SELECT COUNT(*) total,"
            "COALESCE(SUM(status='Resolved'),0) resolved,"
            "COALESCE(SUM(status IN ('Submitted','Verified','Assigned')),0) pending,"
            "COALESCE(SUM(status='In Progress'),0) in_progress "
            'FROM complaints WHERE is_archived=0'
        )
        totals = cursor.fetchone()
        cursor.execute(
            'SELECT category,COUNT(*) count FROM complaints '
            'WHERE is_archived=0 GROUP BY category'
        )
        categories = cursor.fetchall()
        cursor.execute(
            "SELECT DATE_FORMAT(created_at,'%Y-%m') month,COUNT(*) count "
            'FROM complaints WHERE is_archived=0 GROUP BY month ORDER BY month'
        )
        monthly = cursor.fetchall()
    finally:
        cursor.close()
        connection.close()
    return jsonify(totals=totals, categories=categories, monthly=monthly)


@app.get('/api/map/complaints')
@jwt_required()
def map_data():
    rows = get_complaints('WHERE c.latitude IS NOT NULL AND c.longitude IS NOT NULL')
    return jsonify([
        {
            'complaint_code': row['complaint_code'],
            'title': row['title'],
            'category': row['category'],
            'status': row['status'],
            'latitude': float(row['latitude']),
            'longitude': float(row['longitude']),
        }
        for row in rows
    ])


@app.get('/api/complaints/<code>')
@jwt_required()
def complaint_detail(code):
    connection = db()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute(
            'SELECT c.*,u.full_name,d.name department_name '
            'FROM complaints c '
            'JOIN users u ON u.id=c.user_id '
            'LEFT JOIN departments d ON d.id=c.department_id '
            'WHERE c.complaint_code=%s',
            (code,),
        )
        row = cursor.fetchone()
        if not row or (row['is_archived'] and current_user()['role'] != 'admin'):
            return jsonify(error='Complaint not found'), 404

        cursor.execute(
            'SELECT old_status,new_status,remarks,created_at '
            'FROM complaint_status_history WHERE complaint_id=%s ORDER BY created_at ASC',
            (row['id'],),
        )
        history = cursor.fetchall()
    finally:
        cursor.close()
        connection.close()

    serialize_timestamps(row)
    row['image_url'] = f"/uploads/{row['image_path']}" if row['image_path'] else None
    for item in history:
        serialize_timestamps(item, ('created_at',))
    return jsonify(complaint=row, history=history)


@app.get('/api/notifications')
@jwt_required()
def notifications():
    user_id = current_user()['id']
    connection = db()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute(
            'SELECT id,complaint_id,message,is_read,created_at '
            'FROM notifications WHERE user_id=%s ORDER BY created_at DESC LIMIT 20',
            (user_id,),
        )
        rows = cursor.fetchall()
        cursor.execute(
            'SELECT COUNT(*) unread FROM notifications WHERE user_id=%s AND is_read=FALSE',
            (user_id,),
        )
        unread = cursor.fetchone()['unread']
    finally:
        cursor.close()
        connection.close()

    for row in rows:
        serialize_timestamps(row, ('created_at',))
    return jsonify(notifications=rows, unread=unread)


@app.patch('/api/notifications/read')
@jwt_required()
def read_notifications():
    connection = db()
    cursor = connection.cursor()
    try:
        cursor.execute('UPDATE notifications SET is_read=TRUE WHERE user_id=%s', (current_user()['id'],))
        connection.commit()
    finally:
        cursor.close()
        connection.close()
    return jsonify(message='Notifications marked as read')


@app.get('/uploads/<path:name>')
def uploads(name):
    return send_from_directory(UPLOAD_DIR, name)


if __name__ == '__main__':
    app.run(
        host=os.getenv('HOST', '0.0.0.0'),
        port=int(os.getenv('PORT', '5000')),
        debug=os.getenv('FLASK_DEBUG', 'false').lower() == 'true',
    )
