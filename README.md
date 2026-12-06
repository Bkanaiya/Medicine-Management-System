# Medicine Management System

A RESTful backend API for managing pharmacy operations, including medicines, categories, suppliers, purchases, sales, inventory, authentication, and role-based access control.

**Live API:** https://medicine-management-api.onrender.com
**API Documentation:** https://medicine-management-api.onrender.com/api-docs

## Features

- **Medicine Management:** Create, retrieve, update, and manage medicine records.
- **Category Management:** Organize medicines into categories.
- **Supplier Management:** Maintain supplier information.
- **Purchase Management:** Record purchases and received medicine batches.
- **Sales Management:** Process sales and automatically deduct inventory stock.
- **Inventory Management:** View inventory, low-stock medicines, expiring batches, and expired batches.
- **Authentication:** User registration and login using JWT.
- **Password Security:** Password hashing using bcrypt.
- **Role-Based Access Control:** Restrict operations according to user roles.
- **Input Validation:** Request validation using Zod.
- **Centralized Error Handling:** Consistent API error responses.
- **API Documentation:** Interactive Swagger documentation.
- **Integration Testing:** Automated API tests using Node.js Test Runner and Supertest.

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express.js | Backend framework |
| PostgreSQL | Relational database |
| `pg` | PostgreSQL client |
| Zod | Request validation |
| bcrypt | Password hashing |
| JSON Web Token | Authentication |
| Swagger | API documentation |
| Supertest | HTTP integration testing |
| Node.js Test Runner | Automated testing |

## Architecture

The application follows a layered architecture:

```text
Client
  |
  v
Routes
  |
  v
Middleware
  |
  v
Controllers
  |
  v
Service Layer
  |
  v
PostgreSQL Database
```

- **Routes:** Define API endpoints and connect them to middleware and controllers.
- **Middleware:** Handle authentication, authorization, validation, and errors.
- **Controllers:** Handle HTTP requests and responses.
- **Service Layer:** Contains business logic and database operations.
- **Database:** Stores application data in PostgreSQL.

## Project Structure

```text
Medicine-Management-System/
|
├── database/
│   └── schema.sql
|
├── src/
│   ├── app.js
│   ├── server.js
│   |
│   ├── config/
│   │   ├── auth.js
│   │   ├── db.js
│   │   └── swagger.js
│   |
│   ├── controllers/
│   ├── middleware/
│   ├── routes/
│   ├── service/
│   ├── tests/
│   │   ├── helpers/
│   │   └── integration/
│   └── validation/
|
├── .env.example
├── .env.test.example
├── .gitignore
├── package.json
└── package-lock.json
```

## Prerequisites

Install the following:

- Node.js
- npm
- PostgreSQL

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/Bkanaiya/Medicine-Management-System.git
cd Medicine-Management-System
```

### 2. Install dependencies

```bash
npm install
```

### 3. Create the PostgreSQL databases

Create separate databases for development and testing.

Open PostgreSQL using `psql` and execute:

```sql
CREATE DATABASE "Medicine Management System";
CREATE DATABASE medicine_management_test;
```

The development and test databases must remain separate.

### 4. Initialize the database schemas

The database structure is provided in:

```text
database/schema.sql
```

Run the following commands from the project root:

**Development database:**

```bash
psql -U postgres -d "Medicine Management System" -f database/schema.sql
```

**Test database:**

```bash
psql -U postgres -d medicine_management_test -f database/schema.sql
```

Replace `postgres` with your PostgreSQL username if necessary.

### 5. Configure environment variables

The repository provides two environment templates:

- `.env.example` — Development environment.
- `.env.test.example` — Test environment.

Create your local environment files using PowerShell:

```powershell
Copy-Item .env.example .env
Copy-Item .env.test.example .env.test
```

Open both files and replace the placeholder passwords and JWT secrets with your own values.

**Development configuration (`.env`):**

```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_postgresql_password
DB_NAME="Medicine Management System"

JWT_SECRET=your_secure_random_secret
JWT_EXPIRES_IN=1h

PORT=3000
```

**Test configuration (`.env.test`):**

```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_postgresql_password
DB_NAME=medicine_management_test

JWT_SECRET=your_separate_test_secret
JWT_EXPIRES_IN=1h
```

Alternatively, configure `DATABASE_URL` with a PostgreSQL connection string. When `DATABASE_URL` is set, it takes precedence over the individual database connection variables.

**Security:** Never commit `.env` or `.env.test` to GitHub. Never expose database credentials or JWT secrets.

### 6. Start the development server

```bash
npm run dev
```

The API will be available at:

```text
http://localhost:3000
```

The root endpoint can be accessed at:

```text
http://localhost:3000/
```

Expected response:

```text
Express server is running
```

## API Endpoints

All application endpoints are prefixed with `/api`.

| Module | Base Endpoint | Description |
|---|---|---|
| Authentication | `/api/auth` | Registration and login |
| Categories | `/api/categories` | Category management |
| Medicines | `/api/medicines` | Medicine management |
| Suppliers | `/api/suppliers` | Supplier management |
| Purchases | `/api/purchases` | Purchase management |
| Sales | `/api/sales` | Sales management |
| Inventory | `/api/inventory` | Inventory queries |

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Authenticate a user |

Protected endpoints require a JWT access token in the Authorization header:

```http
Authorization: Bearer YOUR_ACCESS_TOKEN
```

### Interactive API Documentation

Swagger UI provides detailed endpoint specifications, request parameters, request bodies, and response formats.

**[Open Swagger API Documentation](https://medicine-management-api.onrender.com/api-docs)**

## Role-Based Access Control

The system supports three roles:

- `admin`
- `pharmacist`
- `cashier`

| Resource | Admin | Pharmacist | Cashier |
|---|---|---|---|
| Categories | Full access | Read | Read |
| Medicines | Full access | Read, Create, Update | Read |
| Suppliers | Full access | Read | No access |
| Purchases | Read, Create, Update | Read, Create, Update | No access |
| Sales | Read, Create | Read, Create | Read, Create |
| Inventory | Read | Read | Read |

Newly registered users receive the `cashier` role by default.

## Testing

The project uses Node.js Test Runner and Supertest for integration testing.

A separate PostgreSQL test database is configured through `.env.test`.

Before running tests:

1. Create the test database.
2. Initialize it using `database/schema.sql`.
3. Configure `.env.test` with the test database credentials.

Run the complete test suite:

```bash
npm test
```

Run an individual integration test:

```bash
node --env-file=.env.test --test src/tests/integration/category.test.js
```

Replace `category.test.js` with the relevant test filename.

**Important:** Keep the test database separate from development and production databases. Tests may create and delete records.

## Deployment

The backend is deployed on Render, with PostgreSQL hosted on Neon.

| Component | Platform |
|---|---|
| Backend Hosting | Render |
| Database Hosting | Neon PostgreSQL |

- **Production API:** https://medicine-management-api.onrender.com
- **API Documentation:** https://medicine-management-api.onrender.com/api-docs

Production environment variables are configured through the hosting provider rather than committed to the repository.

## Available Scripts

| Command | Description |
|---|---|
| `npm install` | Install project dependencies |
| `npm run dev` | Start development server with automatic restart |
| `npm start` | Start the production server |
| `npm test` | Run integration tests |

## Future Improvements

Potential areas for further development:

- Frontend application for pharmacy staff.
- Improved reporting and analytics.
- Audit logging for important inventory and transaction changes.
- Automated database migrations.
- Additional production monitoring and operational safeguards.

## Author

**Kanaiya Aswani**

- GitHub: https://github.com/Bkanaiya
- LinkedIn: https://www.linkedin.com/in/bkanaiyaaswani/