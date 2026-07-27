import httpx
import logging
from typing import Dict, Any, List

import os

logger = logging.getLogger(__name__)

AI_SERVICE_URL = os.getenv("AI_SERVICE_URL", "http://localhost:8001")

async def process_invoice_file_ai(file_bytes: bytes, filename: str) -> Dict[str, Any]:
    async with httpx.AsyncClient() as client:
        try:
            files = {"file": (filename, file_bytes, "application/octet-stream")}
            response = await client.post(f"{AI_SERVICE_URL}/ocr", files=files, timeout=30.0)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Failed to call AI OCR service: {e}")
            return {
                "success": False,
                "error": str(e),
                "fields": {},
                "raw_text": "",
                "overall_confidence": 0.0,
            }

async def evaluate_invoice_anomaly_ai(history: List[Dict[str, Any]], invoice: Dict[str, Any]) -> Dict[str, Any]:
    async with httpx.AsyncClient() as client:
        try:
            payload = {"history": history, "invoice": invoice}
            response = await client.post(f"{AI_SERVICE_URL}/anomaly", json=payload, timeout=15.0)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Failed to call AI Anomaly service: {e}")
            return {
                "should_flag": False,
                "severity": "LOW",
                "reasons": [f"AI Service unavailable: {e}"],
                "anomaly_metadata": {"error": str(e)}
            }

async def calculate_risk_score_ai(seller_id: int, seller: Dict[str, Any], invoice_data: Dict[str, Any] = None) -> Dict[str, Any]:
    async with httpx.AsyncClient() as client:
        try:
            payload = {"seller_id": seller_id, "seller": seller, "invoice_data": invoice_data}
            response = await client.post(f"{AI_SERVICE_URL}/risk-score", json=payload, timeout=15.0)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Failed to call AI Risk service: {e}")
            return {
                "composite_score": 50,
                "risk_level": "NEUTRAL",
                "insights": [f"AI Service unavailable: {e}"],
                "breakdown": {},
                "risk_contributors": {},
                "risk_input_signature": None
            }
