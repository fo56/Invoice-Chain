from fastapi import FastAPI, UploadFile, File, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import uvicorn
import logging

from services.ocr import process_invoice_file
from services.fraud_anomaly import InvoiceAnomalyService
from services.risk_scoring.risk_service import RiskScoringEngine

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Invoice Chain AI Microservice")

anomaly_service = InvoiceAnomalyService()
risk_engine = RiskScoringEngine()

class AnomalyRequest(BaseModel):
    history: List[Dict[str, Any]]
    invoice: Dict[str, Any]

class RiskRequest(BaseModel):
    seller_id: int
    seller: Dict[str, Any]
    invoice_data: Optional[Dict[str, Any]] = None

@app.post("/ocr")
async def extract_ocr(file: UploadFile = File(...)):
    try:
        file_bytes = await file.read()
        result = process_invoice_file(file_bytes, file.filename)
        return result
    except Exception as e:
        logger.error(f"OCR Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/anomaly")
def detect_anomaly(req: AnomalyRequest):
    try:
        result = anomaly_service.evaluate_invoice(req.history, req.invoice)
        return result.to_dict()
    except Exception as e:
        logger.error(f"Anomaly Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/risk-score")
def calculate_risk(req: RiskRequest):
    try:
        result = risk_engine.calculate_score(req.seller_id, req.seller, req.invoice_data)
        return result
    except Exception as e:
        logger.error(f"Risk Scoring Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
