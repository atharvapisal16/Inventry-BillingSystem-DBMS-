from app import app, db, Product, Customer

def seed():
    with app.app_context():
        # Clear existing data
        db.drop_all()
        db.create_all()

        # Add Products
        p1 = Product(name="Widget A", price=10.00, stock=10)
        p2 = Product(name="Gadget B", price=25.50, stock=20)
        p3 = Product(name="Tool C", price=50.00, stock=5)
        
        db.session.add_all([p1, p2, p3])

        # Add Customers
        c1 = Customer(name="John Doe", email="john@example.com", phone="1234567890")
        c2 = Customer(name="Jane Smith", email="jane@example.com", phone="0987654321")
        
        db.session.add_all([c1, c2])
        
        db.session.commit()
        print("Database seeded successfully!")

if __name__ == "__main__":
    seed()
