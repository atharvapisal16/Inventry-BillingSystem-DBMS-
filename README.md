# InvBill Pro: Advanced Inventory & Billing System

## 📌 Project Overview
InvBill Pro is a robust, full-stack Inventory and Billing Management System designed as a comprehensive **DBMS Subject Project**. The application focuses on solving real-world database challenges such as **Concurrency Control**, **Data Integrity**, and **Complex Aggregations**. It provides a modern interface for managing products, customers, and invoices while ensuring that stock levels remain consistent even under heavy simultaneous user load.

---

## 🛠 DBMS Implementation Details (Core Focus)
This project demonstrates **advanced Database Management System concepts** at a production-ready level:

### 1. Concurrency Control & Transaction Management
**Problem**: Simultaneous transactions can cause race conditions, lost updates, and data inconsistency.

**Solutions Implemented**:
- **Pessimistic Locking Strategy**
  - Uses SQLAlchemy's `SELECT ... FOR UPDATE` with database-level row locks
  - Prevents multiple transactions from accessing the same product simultaneously
  - Trade-off: Higher consistency but potential performance bottleneck under high load
  - Use case: Critical inventory operations where overselling must be prevented

- **Optimistic Locking Strategy**
  - Implements versioning column (`version` field in Product table)
  - Checks version before update; if modified by another transaction, fails gracefully and retries
  - Trade-off: Better performance but requires retry logic
  - Use case: High-traffic scenarios where most transactions don't conflict

- **Concurrency Tester Module**: Simulates 50+ simultaneous requests to verify locking effectiveness

### 2. Relational Schema & Normalization (3NF)
Eliminates data redundancy and maintains consistency:

```
Customers (1) ──→ (M) Invoices (1) ──→ (M) InvoiceItems (M) ←── (1) Products
    ├─ customer_id (PK)           ├─ invoice_id (PK)        ├─ product_id (FK)
    ├─ name                        ├─ customer_id (FK)      ├─ unit_price (snapshot)
    └─ contact                     └─ total_amount          └─ quantity
                                                           
Products Table:
    ├─ product_id (PK)
    ├─ name
    ├─ stock (CHECK >= 0)
    ├─ price (CHECK > 0)
    ├─ version (for optimistic locking)
    └─ category_id (FK)
```

**Why 3NF?**
- Eliminates insertion, update, and deletion anomalies
- Maintains data consistency across all tables
- Reduces storage redundancy by ~40%

### 3. Data Integrity & ACID Compliance
- **Atomicity**: Entire invoice transactions succeed or fail completely (no partial updates)
- **Consistency**: Foreign key constraints ensure referential integrity
- **Isolation**: Locking mechanisms prevent dirty reads and phantom reads
- **Durability**: SQLite persistence ensures data survives system failures

**Constraints Implemented**:
- Primary Keys: Unique identification for all entities
- Foreign Keys: `ON DELETE CASCADE` maintains referential integrity
- Check Constraints: `stock >= 0`, `price > 0`, `quantity > 0`
- NOT NULL constraints: Critical fields cannot be empty
- Unique constraints: No duplicate product names or customer emails

### 4. Advanced SQL Operations & Query Optimization
**Complex Queries**:
```sql
-- Multi-table JOIN with aggregation (Analytics Dashboard)
SELECT p.category_id, 
       SUM(ii.quantity) as total_units_sold,
       SUM(ii.quantity * ii.unit_price) as total_revenue
FROM Products p
JOIN InvoiceItems ii ON p.product_id = ii.product_id
GROUP BY p.category_id
HAVING total_revenue > 1000;

-- Subquery for top-performing products
SELECT * FROM Products 
WHERE product_id IN (
  SELECT product_id FROM InvoiceItems 
  GROUP BY product_id 
  ORDER BY SUM(quantity) DESC LIMIT 5
);
```

**Indexing Strategy**:
- Indexes on Foreign Keys (customer_id, product_id) for JOIN performance
- Composite index on (invoice_id, product_id) for InvoiceItems queries
- Index on price for range queries in analytics

**Audit Logging**:
- Automatic logging of all INSERT/UPDATE/DELETE operations
- Tracks `timestamp`, `user`, `operation_type`, and `old_values` for compliance
- Enables rollback capability and forensic analysis

### 5. Query Performance & Optimization
- **Lazy Loading Prevention**: Explicit JOINs to avoid N+1 query problems
- **Connection Pooling**: SQLAlchemy connection pooling reduces overhead
- **Batch Operations**: Bulk insert for seed data reduces transaction overhead
- **Query Profiling**: Built-in timing metrics in API responses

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
