import httpx
import os
from datetime import datetime, timezone

class RiskScoringEngine:
    def should_recompute(self, seller) -> bool:
        if not getattr(seller, "last_updated", None): 
            return True
        diff = datetime.now(timezone.utc) - seller.last_updated.replace(tzinfo=timezone.utc)
        return diff.days >= 30
        
    def calculate_score(self, db, seller_id: int):
        url = os.getenv("AI_SERVICE_URL", "http://localhost:8001")
        try:
            resp = httpx.post(f"{url}/risk-score", json={"seller_id": seller_id, "seller": {}, "invoice_data": None}, timeout=15.0)
            resp.raise_for_status()
            data = resp.json()
        except Exception as e:
            data = {
                "composite_score": 50, 
                "risk_level": "MEDIUM", 
                "insights": [f"AI Service unavailable: {str(e)}"], 
                "breakdown": {}, 
                "model_used": False, 
                "fallback_used": False
            }
        
        # Save result back to db to mimic original behavior
        from app.models import CreditHistory
        seller = db.query(CreditHistory).filter(CreditHistory.seller_id == seller_id).first()
        if seller:
            seller.composite_score = data.get("composite_score", 50)
            seller.payment_history_score = seller.composite_score
            seller.last_updated = datetime.now(timezone.utc)
            db.commit()
            
        return data
