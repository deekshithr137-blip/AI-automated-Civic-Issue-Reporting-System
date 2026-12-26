from werkzeug.security import generate_password_hash

from db import db, db_backend

connection = db()
cursor = connection.cursor()
try:
    insert = (
        "INSERT OR IGNORE INTO users(full_name,email,mobile,password_hash) "
        "VALUES('Demo Citizen','citizen@example.com','9999999999',%s)"
        if db_backend() == 'sqlite'
        else "INSERT IGNORE INTO users(full_name,email,mobile,password_hash) "
        "VALUES('Demo Citizen','citizen@example.com','9999999999',%s)"
    )
    cursor.execute(insert, (generate_password_hash('Citizen123!'),))
    connection.commit()
finally:
    cursor.close()
    connection.close()

print('Demo citizen: citizen@example.com / Citizen123!')
