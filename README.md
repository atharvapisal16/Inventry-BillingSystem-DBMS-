# InvBill Pro: Advanced Inventory & Billing System

## 📌 Project Overview
InvBill Pro is a robust, full-stack Inventory and Billing Management System designed as a comprehensive **DBMS Subject Project**. The application focuses on solving real-world database challenges such as **Concurrency Control**, **Data Integrity**, and **Complex Aggregations**. It provides a modern interface for managing products, customers, and invoices while ensuring that stock levels remain consistent even under heavy simultaneous user load.

---

## 🛠 DBMS Implementation Details (Core Focus)
This project is built to demonstrate advanced Database Management System concepts:

### 1. Concurrency Control (Transaction Management)
To prevent "Lost Updates" and "Overselling" (where two users buy the last item simultaneously), the system implements two locking strategies:
- **Pessimistic Locking**: Uses `SELECT ... FOR UPDATE` via SQLAlchemy. This locks the specific product row during a transaction, forcing other transactions to wait until the first one completes.
- **Optimistic Locking**: Uses a `version` column strategy. Before updating, the system checks if the version matches the one read at the start. If another process changed it, the transaction fails and retries, ensuring data consistency without long-held locks.

### 2. Relational Schema & Normalization
The database follows **3rd Normal Form (3NF)** to eliminate data redundancy:
- **Product**: Stores inventory items with categories and stock levels.
- **Customer**: Stores unique client information.
- **Invoice**: Header table for transactions (linked to Customer).
- **InvoiceItem**: Junction table (Normalizing the Many-to-Many relationship between Invoices and Products) storing snapshot data like `unit_price` at the time of sale.

### 3. Data Integrity & Constraints
- **Referential Integrity**: Managed through Foreign Keys with `ON DELETE CASCADE` on invoice items.
- **Check Constraints**: Application and Database level checks to ensure `stock >= 0` and `price > 0`.
- **Atomicity (ACID)**: Every invoice creation is wrapped in a database transaction. If stock is insufficient for even one item in a multi-item invoice, the entire transaction is rolled back.

### 4. Advanced SQL Operations
The system utilizes complex SQL queries for business intelligence:
- **Joins & Aggregations**: The Analytics engine joins `Product` and `InvoiceItem` tables with `GROUP BY` and `SUM` to generate real-time revenue reports by category.
- **Audit Logging**: An automated triggers-like pattern in the backend logs every `INSERT` and `UPDATE` into an `AuditLog` table for system transparency.

---

## 🏗 Tech Stack
- **Database**: SQLite (via SQLAlchemy ORM for DBMS independence).
- **Backend**: Python Flask (REST API).
- **Frontend**: React.js with Tailwind CSS (Modern Dashboard).
- **State Management**: React Hooks & Axios.

---

## 🚀 Features
- **Dashboard**: Real-time stats (Total Revenue, Inventory Value, Low Stock Alerts).
- **Product Module**: CRUD operations with Category-wise classification.
- **Customer Module**: Comprehensive client record management.
- **Billing System**: Transactional invoice generation with automatic stock adjustment.
- **Audit Log**: A complete history of every database event.
- **Concurrency Tester**: Built-in tool to simulate simultaneous requests and verify locking mechanisms.

---

## 📂 Project Structure
- `backend/models.py`: Defines the Relational Schema and SQLAlchemy Models.
- `backend/app.py`: Contains the REST API endpoints and Transactional Logic.
- `frontend/src/App.jsx`: The interactive React Dashboard.
- `concurrency_test.py`: A Python script to stress-test the DBMS locking strategies.

---

## 🔧 Installation & Setup

1. **Clone the repository** and navigate to the folder.
2. **Setup Backend**:
   ```bash
   cd backend
   pip install -r requirements.txt
   python app.py
   ```
3. **Setup Frontend**:
   ```bash
   cd frontend
   npm install
   node node_modules/vite/bin/vite.js --port 3000
   ```
4. **Seed Database**:
   ```bash
   cd backend
   python seed.py
   ```

---

## 📊 Database Insight (Example Query)
The Sales-by-Category analytics uses the following logic:
```sql
SELECT p.category, SUM(ii.quantity * ii.unit_price) as revenue
FROM product p
JOIN invoice_item ii ON p.id = ii.product_id
GROUP BY p.category;
```
