from flask import Flask, request, jsonify
from flask_cors import CORS
from models import db, Product, Customer, Invoice, InvoiceItem, AuditLog
from sqlalchemy import func
import os
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

basedir = os.path.abspath(os.path.dirname(__file__))
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///' + os.path.join(basedir, 'inventory.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db.init_app(app)

def log_activity(action, details):
    try:
        log = AuditLog(action=action, details=details)
        db.session.add(log)
        db.session.commit()
    except Exception as e:
        logger.error(f"Error logging activity: {e}")
        db.session.rollback()

with app.app_context():
    db.create_all()

@app.errorhandler(Exception)
def handle_exception(e):
    logger.error(f"Unhandled Exception: {str(e)}", exc_info=True)
    return jsonify({"error": "Internal Server Error", "message": str(e)}), 500

# --- Product Endpoints ---
@app.route('/api/products', methods=['GET'])
def get_products():
    search = request.args.get('search')
    if search:
        products = Product.query.filter(Product.name.contains(search)).all()
    else:
        products = Product.query.all()
    return jsonify([p.to_dict() for p in products])

@app.route('/api/products', methods=['POST'])
def create_product():
    data = request.get_json()
    if not data:
        return jsonify({"error": "Missing JSON data"}), 400
    
    try:
        new_product = Product(
            name=data['name'],
            category=data.get('category', 'General'),
            price=float(data['price']),
            stock=int(data['stock'])
        )
        db.session.add(new_product)
        db.session.commit()
        log_activity("PRODUCT_CREATED", f"Created product: {new_product.name}")
        return jsonify(new_product.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400

@app.route('/api/products/<int:id>', methods=['PUT'])
def update_product(id):
    product = Product.query.get_or_404(id)
    data = request.get_json()
    if not data:
        return jsonify({"error": "Missing JSON data"}), 400
        
    product.name = data.get('name', product.name)
    product.price = data.get('price', product.price)
    product.stock = data.get('stock', product.stock)
    db.session.commit()
    return jsonify(product.to_dict())

# --- Customer Endpoints ---
@app.route('/api/customers', methods=['GET'])
def get_customers():
    customers = Customer.query.all()
    return jsonify([c.to_dict() for c in customers])

@app.route('/api/customers', methods=['POST'])
def create_customer():
    data = request.get_json()
    if not data:
        return jsonify({"error": "Missing JSON data"}), 400
    
    try:
        new_customer = Customer(
            name=data['name'],
            email=data.get('email'),
            phone=data.get('phone')
        )
        db.session.add(new_customer)
        db.session.commit()
        log_activity("CUSTOMER_CREATED", f"Added customer: {new_customer.name}")
        return jsonify(new_customer.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400

# --- Invoice Endpoints ---
@app.route('/api/invoices', methods=['GET'])
def get_invoices():
    invoices = Invoice.query.order_by(Invoice.invoice_date.desc()).all()
    return jsonify([i.to_dict() for i in invoices])

@app.route('/api/invoices/<int:invoice_id>', methods=['GET'])
def get_invoice(invoice_id):
    invoice = Invoice.query.get_or_404(invoice_id)
    return jsonify(invoice.to_dict())

@app.route('/api/invoices', methods=['POST'])
def create_invoice():
    data = request.get_json()
    if not data:
        return jsonify({"error": "Missing JSON data"}), 400
        
    customer_id = data.get('customer_id')
    items = data.get('items')
    locking_strategy = request.args.get('strategy', 'pessimistic')

    if not customer_id or not items:
        return jsonify({"error": "Missing customer_id or items"}), 400

    try:
        if locking_strategy == 'pessimistic':
            return create_invoice_pessimistic(customer_id, items)
        else:
            return create_invoice_optimistic(customer_id, items)
    except Exception as e:
        db.session.rollback()
        logger.error(f"Invoice creation failed: {str(e)}")
        return jsonify({"error": str(e)}), 400

def create_invoice_pessimistic(customer_id, items):
    invoice = Invoice(customer_id=customer_id, total_amount=0)
    db.session.add(invoice)
    db.session.flush()

    total = 0
    for item in items:
        product_id = item['product_id']
        qty = int(item['quantity'])

        product = Product.query.with_for_update().get(product_id)
        if not product:
            raise Exception(f"Product ID {product_id} not found")
        
        if product.stock < qty:
            raise Exception(f"Insufficient stock for {product.name} (Available: {product.stock}, Requested: {qty})")

        product.stock -= qty
        unit_price = float(product.price)
        total += unit_price * qty

        invoice_item = InvoiceItem(
            invoice_id=invoice.id,
            product_id=product_id,
            quantity=qty,
            unit_price=unit_price
        )
        db.session.add(invoice_item)

    invoice.total_amount = total
    db.session.commit()
    log_activity("INVOICE_CREATED", f"Invoice #{invoice.id} created for Customer ID {customer_id}. Total: {total}")
    return jsonify(invoice.to_dict()), 201

def create_invoice_optimistic(customer_id, items):
    invoice = Invoice(customer_id=customer_id, total_amount=0)
    db.session.add(invoice)
    db.session.flush()

    total = 0
    for item in items:
        product_id = item['product_id']
        qty = int(item['quantity'])

        product = Product.query.get(product_id)
        if not product:
            raise Exception(f"Product ID {product_id} not found")
        
        current_version = product.version
        if product.stock < qty:
            raise Exception(f"Insufficient stock for {product.name}")

        # Update with version check
        affected_rows = Product.query.filter_by(id=product_id, version=current_version).update({
            "stock": Product.stock - qty,
            "version": Product.version + 1
        })

        if affected_rows == 0:
            raise Exception(f"Concurrency conflict for {product.name}. Please retry.")

        unit_price = float(product.price)
        total += unit_price * qty

        invoice_item = InvoiceItem(
            invoice_id=invoice.id,
            product_id=product_id,
            quantity=qty,
            unit_price=unit_price
        )
        db.session.add(invoice_item)

    invoice.total_amount = total
    db.session.commit()
    log_activity("INVOICE_CREATED", f"Invoice #{invoice.id} created for Customer ID {customer_id}. Total: {total}")
    return jsonify(invoice.to_dict()), 201

@app.route('/api/logs', methods=['GET'])
def get_logs():
    logs = AuditLog.query.order_by(AuditLog.timestamp.desc()).limit(50).all()
    return jsonify([log.to_dict() for log in logs])

@app.route('/api/analytics', methods=['GET'])
def get_analytics():
    # 1. Revenue by Category (Advanced SQL: Group By + Join)
    category_revenue = db.session.query(
        Product.category,
        func.sum(InvoiceItem.quantity * InvoiceItem.unit_price).label('revenue')
    ).join(InvoiceItem, Product.id == InvoiceItem.product_id).group_by(Product.category).all()

    # 2. Stock Value (Aggregation)
    total_stock_value = db.session.query(func.sum(Product.price * Product.stock)).scalar() or 0

    # 3. Monthly Sales (Advanced SQL: Date Truncation + Group By)
    # Note: SQLite specific date handling
    monthly_sales = db.session.query(
        func.strftime('%Y-%m', Invoice.invoice_date).label('month'),
        func.sum(Invoice.total_amount).label('total')
    ).group_by('month').order_by('month').limit(6).all()

    return jsonify({
        'category_revenue': [{'category': c, 'revenue': float(r)} for c, r in category_revenue],
        'total_stock_value': float(total_stock_value),
        'monthly_sales': [{'month': m, 'total': float(t)} for m, t in monthly_sales]
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)
