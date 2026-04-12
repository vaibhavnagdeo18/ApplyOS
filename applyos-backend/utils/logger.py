"""
Structured JSON logger for ApplyOS.
Every log line is parseable JSON, enabling easy debugging and audit trails.

Usage:
    from utils.logger import logger
    logger.log("info", "agent.browse.start", user_id=uid, roles=roles)
    logger.log("error", "job.apply.failed", job_id=job_id, reason=str(e), attempt_num=1)
"""
import json
import sys
import logging
from datetime import datetime, timezone


class StructuredLogger:
    """Emits structured JSON log lines to stdout."""

    def log(self, level: str, event: str, **kwargs):
        entry = {
            "ts":      datetime.now(timezone.utc).isoformat(),
            "level":   level.upper(),
            "event":   event,
            "user_id": kwargs.pop("user_id", "system"),
            "run_id":  kwargs.pop("run_id", ""),
            "job_id":  kwargs.pop("job_id", ""),
            **kwargs,
        }
        print(json.dumps(entry, default=str), flush=True)

    def info(self, event: str, **kwargs):
        self.log("info", event, **kwargs)

    def warn(self, event: str, **kwargs):
        self.log("warn", event, **kwargs)

    def error(self, event: str, **kwargs):
        self.log("error", event, **kwargs)

    def debug(self, event: str, **kwargs):
        self.log("debug", event, **kwargs)


# Singleton — import and use everywhere
logger = StructuredLogger()

# Standard Python logger shim (for libraries that use logging.getLogger)
_std_handler = logging.StreamHandler(sys.stdout)
_std_handler.setFormatter(logging.Formatter(
    '{"ts":"%(asctime)s","level":"%(levelname)s","logger":"%(name)s","msg":"%(message)s"}'
))
logging.basicConfig(handlers=[_std_handler], level=logging.INFO)
