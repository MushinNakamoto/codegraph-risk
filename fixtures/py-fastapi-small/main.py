# fixtures/py-fastapi-small/main.py
from fastapi import FastAPI
import requests
from sqlalchemy import create_engine

app = FastAPI()
db = create_engine('sqlite:///test.db')

@app.get("/users")
def get_users():
    with db.connect() as conn:
        conn.execute("SELECT * FROM users")
    return {"status": "ok"}

@app.get("/posts")
def get_posts():
    with db.connect() as conn:
        conn.execute("SELECT * FROM posts")
    return {"status": "ok"}

@app.get("/external")
def get_external():
    response = requests.get("https://example.com")
    return {"data": response.text}
