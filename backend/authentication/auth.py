import os
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from .database import get_db
from .models import User

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, hashed_password: str) -> bool:
    return pwd_context.verify(password, hashed_password)


def create_access_token(user: User) -> str:
    secret_key = os.getenv("SECRET_KEY")
    if not secret_key:
        raise RuntimeError("SECRET_KEY is not configured")
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30")))
    return jwt.encode({"sub": str(user.id), "email": user.email, "exp": expires_at}, secret_key, algorithm=os.getenv("ALGORITHM", "HS256"))


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    credentials_error = HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Could not validate credentials", headers={"WWW-Authenticate": "Bearer"})
    secret_key = os.getenv("SECRET_KEY")
    if not secret_key:
        raise credentials_error
    try:
        payload = jwt.decode(token, secret_key, algorithms=[os.getenv("ALGORITHM", "HS256")])
        user_id = payload.get("sub")
        if not user_id:
            raise credentials_error
        user = db.get(User, int(user_id))
    except (JWTError, ValueError):
        raise credentials_error from None
    if user is None:
        raise credentials_error
    return user