import os
from db import db
from werkzeug.security import generate_password_hash

c = db()
q = c.cursor()
try:
    insert = (
        "INSERT OR IGNORE INTO users(full_name,email,mobile,password_hash) "
        "VALUES('Demo Citizen','citizen@example.com','9999999999',%s)"
        if os.getenv('DB_BACKEND', 'mysql').lower() == 'sqlite'
        else "INSERT IGNORE INTO users(full_name,email,mobile,password_hash) "
        "VALUES('Demo Citizen','citizen@example.com','9999999999',%s)"
    )
    q.execute(insert, (generate_password_hash('Citizen123!'),))
    c.commit()
finally:
    q.close()
    c.close()

print('Demo citizen: citizen@example.com / Citizen123!')
