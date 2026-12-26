import pandas as pd
from app.database import SessionLocal
from app.models import User, UserRole, MarketplaceTransaction, MarketplaceListing
from sqlalchemy.orm import Session
import os

def seed_users(db: Session):
    print("Seeding users from Loan_approval_data_2025.csv...")
    try:
        df = pd.read_csv("../ai/data/Loan_approval_data_2025.csv")
        users = []
        for _, row in df.head(1000).iterrows():
            seller_id = int(row["customer_id"].replace("CUST", ""))
            
            # Check if user exists
            existing = db.query(User).filter(User.id == seller_id).first()
            if not existing:
                u = User(
                    id=seller_id,
                    email=f"seller{seller_id}@example.com",
                    password_hash="hashed_password_mock",
                    role=UserRole.SELLER,
                    full_name=f"Seller {seller_id}",
                    company_name=f"Company {seller_id}",
                    is_active=True,
                    email_verified=True
                )
                users.append(u)
        
        if users:
            db.add_all(users)
            db.commit()
            print(f"Inserted {len(users)} users.")
        else:
            print("Users already seeded.")
            
        # Also ensure an admin and multiple investors exist
        if not db.query(User).filter(User.email == "admin@example.com").first():
            db.add(User(email="admin@example.com", password_hash="hash", role=UserRole.ADMIN, full_name="Admin", is_active=True))
            
        for i in range(1, 11):
            inv_email = f"investor{i}@example.com"
            if not db.query(User).filter(User.email == inv_email).first():
                db.add(User(email=inv_email, password_hash="hash", role=UserRole.INVESTOR, full_name=f"Investor {i}", is_active=True))
        db.commit()
            
    except Exception as e:
        db.rollback()
        print(f"Error seeding users: {e}")


def seed_transactions(db: Session):
    import random
    print("Seeding some mock transactions...")
    from app.models import Invoice
    # Grab a few invoices
    invoices = db.query(Invoice).limit(30).all()
    investors = db.query(User).filter(User.role == UserRole.INVESTOR).all()
    
    if not investors:
        print("No investors found.")
        return
        
    txs = []
    listings = []
    for inv in invoices:
        listing = MarketplaceListing(
            invoice_id=inv.id,
            seller_id=inv.seller_id,
            listing_type="fixed",
            status="sold",
            ask_price=inv.amount * 0.9,
            share_price=inv.amount * 0.9,
            total_shares=1,
            available_shares=0
        )
        listings.append(listing)
        db.add(listing)
        db.flush() # get listing id
        
        buyer = random.choice(investors)
        tx = MarketplaceTransaction(
            invoice_id=inv.id,
            listing_id=listing.id,
            buyer_id=buyer.id,
            seller_id=inv.seller_id,
            tx_type="buy",
            amount=listing.ask_price,
            status="completed"
        )
        txs.append(tx)
        
        inv.status = "sold"
        
    if txs:
        db.add_all(txs)
        db.commit()
        print(f"Seeded {len(txs)} transactions.")
    else:
        print("No transactions to seed.")


import sys
import subprocess

if __name__ == "__main__":
    db = SessionLocal()
    seed_users(db)
    
    # After users are seeded, run the other scripts
    print("Running risk data seeder...")
    subprocess.run([sys.executable, "-m", "scripts.seed_risk_data"])
    
    print("Running invoice seeder...")
    subprocess.run([sys.executable, "-m", "scripts.reset_and_seed_invoices", "--dataset", "../ai/data/newest_invoices_data.csv", "--limit", "100"])
    
    seed_transactions(db)
    db.close()
    print("All seeding completed.")
