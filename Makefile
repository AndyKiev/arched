# run FastAPI
run-backend:
	uvicorn backend.main:app --host 127.0.0.1 --port 8007 --reload

# run npm
run-frontend:
	cd frontend && export VITE_BACKEND_API_URL=http://127.0.0.1:8007 && npm run dev -- --host 127.0.0.1

# TODO треба тестувати
#alembic migration
migrate:
	cd backend && alembic -c alembic.ini revision --autogenerate -m "$(name)"

#alembic upgrade
upgrade:
	cd backend && alembic -c alembic.ini upgrade head

#alembic migration test DB
migrate-test:
	cd backend && alembic -c alembic_test.ini revision --autogenerate -m "$(name)"

#alembic upgrade test DB
upgrade-test:
	cd backend && alembic -c alembic_test.ini upgrade head
