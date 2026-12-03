from dotenv import load_dotenv

load_dotenv()

from app import create_app


# Vercel detects this WSGI application from the backend project's root.
app = create_app()
