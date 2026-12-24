import boto3
import pytest
from botocore.stub import Stubber

import awsS3
from routes import adminRoutes


@pytest.fixture
def storage(monkeypatch):
    client = boto3.client(
        "s3", region_name="auto", aws_access_key_id="test", aws_secret_access_key="test",
        endpoint_url="https://storage.test/files",
    )
    monkeypatch.setattr(awsS3, "_client", lambda: client)
    monkeypatch.setattr(adminRoutes, "bucket", "files")
    with Stubber(client) as stub:
        yield stub


def test_a_missing_key_means_storage_is_up(storage):
    storage.add_client_error("get_object", "NoSuchKey", http_status_code=404)
    assert adminRoutes._timed(adminRoutes._probe_storage)[0] is True


@pytest.mark.parametrize("code,status", [
    ("NoSuchBucket", 404), ("AccessDenied", 403), ("InvalidAccessKeyId", 403), ("InternalError", 500),
])
def test_other_errors_mean_storage_is_down(storage, code, status):
    storage.add_client_error("get_object", code, http_status_code=status)
    ok, _, detail = adminRoutes._timed(adminRoutes._probe_storage)
    assert ok is False
    assert code in detail


def test_storage_is_down_when_no_bucket_is_set(monkeypatch):
    monkeypatch.setattr(adminRoutes, "bucket", None)
    assert adminRoutes._timed(adminRoutes._probe_storage)[0] is False
