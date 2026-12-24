"""
Permanent deletion of certificates, batch jobs and whole organisations.

Files go before rows: if storage fails, the item stays listed and the delete can
be retried. An organisation is deleted in chunks, so a retry picks up where the
last attempt stopped.
"""

import os
import shutil

from awsS3 import delete_files
from bulk.jobs import BATCH_DIR
from certificates import safe_key
from config import allCertImgPath, allCertPdfPath, allIdImgPath, allIdPdfPath, bucket
from dataHandling import configureMySQL
from idCard import file_key
from tenancy import TenancyError
from verification import ID_CARD_PREFIX

CHUNK = 250

# Progress is saved after every row, so a render this quiet was cut off by a restart.
STALLED_AFTER_SECONDS = 600
RENDERING = ("STATUS='RENDERING' AND UNIX_TIMESTAMP(UPDATED_ON) + {} > UNIX_TIMESTAMP(NOW())"
             .format(STALLED_AFTER_SECONDS))


class StillRendering(Exception):
    """The batch is being issued right now."""


def _paths(img_folder, pdf_folder, org_id, keys):
    return [os.path.join(folder, org_id, key + extension)
            for key in keys
            for folder, extension in ((img_folder, ".png"), (pdf_folder, ".pdf"))]


def _remove_files(paths):
    if bucket:
        delete_files(paths, bucket)
    for path in paths:
        if os.path.exists(path):
            os.remove(path)


def delete_certificate(org_id, uid):
    """Returns False if this organisation has no such certificate."""
    if uid.lower().startswith(ID_CARD_PREFIX):
        return False
    db = configureMySQL()
    cur = db.cursor()
    try:
        cur.execute(
            "SELECT RECIPIENT_NAME, CREATED_ON FROM CERTIFICATE_VERIFY WHERE CERT_UID=%s AND CLIENT_ID=%s",
            (uid, org_id),
        )
        record = cur.fetchone()
        if not record:
            return False

        key = safe_key(uid)
        _remove_files(_paths(allCertImgPath, allCertPdfPath, org_id, [key]))

        # CERTIFICATE_DETAILS has no uid. Its file link contains it; a row saved
        # without storage has no link and is the next one made for that name.
        cur.execute(
            "SELECT ID FROM CERTIFICATE_DETAILS WHERE CLIENT_ID=%s AND INSTR(CERTIFICATE_IMG_PATH, %s) > 0 LIMIT 1",
            (org_id, "/" + key + ".png"),
        )
        row = cur.fetchone()
        if not row:
            cur.execute(
                "SELECT ID FROM CERTIFICATE_DETAILS WHERE CLIENT_ID=%s AND CERTIFICATE_NAME=%s "
                "AND CERTIFICATE_IMG_PATH IS NULL AND CREATED_ON >= %s ORDER BY ID LIMIT 1",
                (org_id, *record),
            )
            row = cur.fetchone()
        if row:
            cur.execute("DELETE FROM CERTIFICATE_DETAILS WHERE ID=%s", row)
        cur.execute("DELETE FROM CERTIFICATE_VERIFY WHERE CERT_UID=%s AND CLIENT_ID=%s", (uid, org_id))
        db.commit()
        return True
    finally:
        cur.close()
        db.close()


def delete_job(org_id, job_id):
    """Delete a batch's uploaded list and zip. The certificates it issued stay."""
    db = configureMySQL()
    cur = db.cursor()
    try:
        job = (job_id, org_id)
        cur.execute("SELECT {} FROM BATCH_JOBS WHERE JOB_ID=%s AND CLIENT_ID=%s".format(RENDERING), job)
        row = cur.fetchone()
        if not row:
            return False
        if row[0]:
            raise StillRendering()
        zip_path = os.path.join(BATCH_DIR, org_id, "batch_{}.zip".format(job_id))
        if os.path.exists(zip_path):
            os.remove(zip_path)
        cur.execute("DELETE FROM BATCH_JOBS WHERE JOB_ID=%s AND CLIENT_ID=%s", job)
        db.commit()
        return True
    finally:
        cur.close()
        db.close()


def delete_organisation(org_id, user_id, typed_name):
    """Delete an organisation, its members and everything it made."""
    db = configureMySQL()
    cur = db.cursor()
    try:
        # A session keeps its role for hours, so ask the database who owns this.
        cur.execute(
            "SELECT o.NAME FROM ORGANISATIONS o JOIN USERS u ON u.ORG_ID = o.ORG_ID "
            "WHERE o.ORG_ID=%s AND u.USER_ID=%s AND u.ROLE='owner' AND u.STATUS='active'",
            (org_id, user_id),
        )
        row = cur.fetchone()
        if not row:
            raise TenancyError("Only an owner can delete the organisation.")
        if not isinstance(typed_name, str) or typed_name.strip() != row[0].strip():
            raise TenancyError("Type the organisation's name exactly to delete it.")
        cur.execute("SELECT COUNT(*) FROM BATCH_JOBS WHERE CLIENT_ID=%s AND " + RENDERING, (org_id,))
        if cur.fetchone()[0]:
            raise StillRendering()

        while True:
            cur.execute(
                "SELECT CERT_UID FROM CERTIFICATE_VERIFY WHERE CLIENT_ID=%s AND CERT_UID NOT LIKE %s "
                "LIMIT {}".format(CHUNK),
                (org_id, ID_CARD_PREFIX + "%"),
            )
            uids = [r[0] for r in cur.fetchall()]
            if not uids:
                break
            _remove_files(_paths(allCertImgPath, allCertPdfPath, org_id, map(safe_key, uids)))
            cur.execute(
                "DELETE FROM CERTIFICATE_VERIFY WHERE CLIENT_ID=%s AND CERT_UID IN ({})".format(
                    ",".join(["%s"] * len(uids))),
                (org_id, *uids),
            )
            db.commit()

        cur.execute("SELECT ID_NAME FROM ID_DETAILS WHERE CLIENT_ID=%s", (org_id,))
        cards = [file_key(r[0]) for r in cur.fetchall()]
        _remove_files(_paths(allIdImgPath, allIdPdfPath, org_id, cards))
        for folder in (allCertImgPath, allCertPdfPath, allIdImgPath, allIdPdfPath, BATCH_DIR):
            shutil.rmtree(os.path.join(folder, org_id), ignore_errors=True)

        for table in ("CERTIFICATE_VERIFY", "CERTIFICATE_DETAILS", "ID_DETAILS",
                      "TEMPLATE_DETAILS", "BATCH_JOBS"):
            cur.execute("DELETE FROM {} WHERE CLIENT_ID=%s".format(table), (org_id,))
        for table in ("USERS", "ORGANISATIONS"):
            cur.execute("DELETE FROM {} WHERE ORG_ID=%s".format(table), (org_id,))
        db.commit()
    finally:
        cur.close()
        db.close()
