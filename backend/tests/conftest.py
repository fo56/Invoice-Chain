import os
import tempfile

# These must be set before the app is imported.
os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/app.db"
os.environ["JWT_SECRET"] = "test-secret-for-pytest-only"
os.environ["BLOCKCHAIN_SYNC_ENABLED"] = "false"
os.environ["INVOICE_STORAGE_MODE"] = "local"
os.environ["AI_SERVICE_URL"] = "http://127.0.0.1:9"
os.environ["BLOCKCHAIN_RPC_URL"] = "http://127.0.0.1:9"
os.environ["INVOICE_NFT_CONTRACT_ADDRESS"] = (
    "0x0000000000000000000000000000000000000001"
)
