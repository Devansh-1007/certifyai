"""
ID-card generation — rendered through the template engine (replaces the legacy
QR-paste onto idCard.png; the base image / barcode path was broken).
"""

import os
import json
import base64
import logging

from flask import jsonify
from img2pdf import convert

from config import bucket, allIdImgPath, allIdPdfPath
from awsS3 import delete_file, upload_file, getSignedUrl
from dataHandling import configureMySQL
from templateEngine import render_template
import verification

logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s"
)

_PRESET = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                       "templateEngine", "presets", "default_id_card.json")


def file_key(name):
    """
    Escape path separators so a name can't reach another folder. Other names
    stay as they are, which keeps files saved earlier reachable.
    """
    return name.replace("%", "%25").replace("/", "%2F").replace("\\", "%5C")


def delete_card(name, org_id):
    """
    Delete a card's files, then its rows, so a storage failure leaves the card
    listed and the delete can be retried. Returns False if there is no such card.
    """
    db = configureMySQL()
    cur = db.cursor()
    cur.execute("SELECT ID_NAME FROM ID_DETAILS WHERE ORG_ID=%s AND ID_NAME=%s", (org_id, name))
    stored_names = [row[0] for row in cur.fetchall()]
    if not stored_names:
        return False

    for stored in stored_names:
        for folder, extension in ((allIdImgPath, ".png"), (allIdPdfPath, ".pdf")):
            path = os.path.join(folder, org_id, file_key(stored) + extension)
            if bucket:
                delete_file(path, bucket)
            if os.path.exists(path):
                os.remove(path)

    cur.execute(
        "DELETE FROM CERTIFICATE_VERIFY WHERE CLIENT_ID=%s AND RECIPIENT_NAME=%s AND CERT_UID LIKE %s",
        (org_id, name, verification.ID_CARD_PREFIX + "%"),
    )
    cur.execute("DELETE FROM ID_DETAILS WHERE ORG_ID=%s AND ID_NAME=%s", (org_id, name))
    db.commit()
    return True


def generateID(ID_NAME, CLIENT_ID, ISSUER, ORG_NAME=None):
    try:
        with open(_PRESET) as f:
            template = json.load(f)

        issue_date = verification.today()
        uid, _ = verification.create_record(
            CLIENT_ID, ID_NAME, None, issue_date, prefix=verification.ID_CARD_PREFIX,
        )
        verify_url = verification.verify_url(uid)
        data = {
            "HOLDER_NAME": ID_NAME,
            "ISSUER": ISSUER,
            "ORG_NAME": ORG_NAME or ISSUER,
            "ISSUE_DATE": issue_date,
            "QR_DATA": verify_url,
        }
        image = render_template(template, data)

        img_folder = os.path.join(allIdImgPath, CLIENT_ID)
        pdf_folder = os.path.join(allIdPdfPath, CLIENT_ID)
        os.makedirs(img_folder, exist_ok=True)
        os.makedirs(pdf_folder, exist_ok=True)
        img_path = os.path.join(img_folder, file_key(ID_NAME) + ".png")
        pdf_path = os.path.join(pdf_folder, file_key(ID_NAME) + ".pdf")
        image.save(img_path)
        with open(pdf_path, "wb") as f:
            f.write(convert(img_path))

        image_url = pdf_url = None
        try:
            upload_file(img_path, bucket, img_path)
            upload_file(pdf_path, bucket, pdf_path)
            image_url = getSignedUrl(img_path, bucket)
            pdf_url = getSignedUrl(pdf_path, bucket)
        except Exception as e:
            logging.warning("Object storage unavailable (%s) — serving local copy", str(e))

        with open(img_path, "rb") as b:
            encoded = base64.b64encode(b.read()).decode("utf-8")

        return jsonify({
            "status": "Success",
            "description": "Id generated",
            "ID_DETAILS": {
                "ID_NAME": ID_NAME,
                "CLIENT_ID": CLIENT_ID,
                "VERIFY_URL": verify_url,
                "IMAGE_URL": image_url,
                "PDF_URL": pdf_url,
                "BASE64": encoded,
            },
        })
    except Exception as e:
        logging.error("Error generating ID for Client '%s': %s", CLIENT_ID, str(e))
        return jsonify({"status": "Error", "description": "Id generation failed: " + str(e)})
