import httpx
import os

class InvoiceAnomalyService:
    def evaluate_invoice(self, db, invoice):
        # Convert SQLAlchemy invoice to dict for AI service
        inv_dict = {
            "amount": float(invoice.amount) if getattr(invoice, "amount", None) else 0.0, 
            "seller_id": invoice.seller_id, 
            "created_at": str(getattr(invoice, "created_at", ""))
        }
        
        url = os.getenv("AI_SERVICE_URL", "http://localhost:8001")
        try:
            resp = httpx.post(f"{url}/anomaly", json={"history": [], "invoice": inv_dict}, timeout=15.0)
            resp.raise_for_status()
            data = resp.json()
        except Exception as e:
            data = {
                "should_flag": False, 
                "severity": "LOW", 
                "reasons": [f"AI Service unavailable: {str(e)}"], 
                "anomaly_metadata": {"error": str(e)}
            }
            
        class AnomalyResult:
            def __init__(self, d):
                self.should_flag = d.get("should_flag", False)
                self.severity = d.get("severity", "LOW")
                self.reasons = d.get("reasons", [])
                self.anomaly_metadata = d.get("anomaly_metadata", {})
            
            def to_dict(self):
                return {
                    "should_flag": self.should_flag,
                    "severity": self.severity,
                    "reasons": self.reasons,
                    "anomaly_metadata": self.anomaly_metadata
                }
                
        return AnomalyResult(data)
