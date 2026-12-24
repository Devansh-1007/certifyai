"""ID-card routes — all protected by require_client."""

import logging

from flask import Blueprint, request, jsonify, send_file, g
from flasgger import swag_from

from config import bucket, allIdImgPath, allIdPdfPath
from middleware import require_member
from models import Client, IdCard
from idCard import delete_card, file_key, generateID
from awsS3 import downloadFile
from authentication import verify_ID
from dataHandling import getIDInfo, insertId, getAllFile
from routes import swagger_doc
import tenancy
import verification

logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s"
)

id_bp = Blueprint("ids", __name__)


@id_bp.route("/generateId", methods=["POST"])
@swag_from(swagger_doc("generate_id.yaml"))
@require_member(creates=True)
def generateId():
    try:
        data = request.get_json()
        ID_NAME = data["ID_NAME"]
        CURRENT_CLIENT = g.client_id

        if verify_ID(ID_NAME, CURRENT_CLIENT, "ID_DETAILS"):
            details = {
                "status": "Success",
                "description": "Id already exists",
                "ID_DETAILS": {
                    "ID_NAME": ID_NAME,
                    "CREATED_BY": CURRENT_CLIENT,
                    "IMAGE_URL": getIDInfo("ID_IMG_PATH", ID_NAME, "ID_DETAILS", CURRENT_CLIENT),
                    "PDF_URL": getIDInfo("ID_PDF_PATH", ID_NAME, "ID_DETAILS", CURRENT_CLIENT),
                },
            }
            logging.info("Id already exists for CLIENT_ID: %s", CURRENT_CLIENT)
            return jsonify(details)

        client = Client(CURRENT_CLIENT, "NULL", "NULL", "NULL", "NULL")
        org = tenancy.get_organisation(g.org_id) or {}
        result = generateID(
            ID_NAME, client.CLIENT_ID, org.get("NAME") or client.CLIENT_ID,
            ORG_NAME=data.get("ORG_NAME"),
        ).json
        client.ID = IdCard(ID_NAME, "NULL", "NULL")
        client.ID.ID_IMG_PATH = result["ID_DETAILS"]["IMAGE_URL"]
        client.ID.ID_PDF_PATH = result["ID_DETAILS"]["PDF_URL"]

        if insertId(client.ID, client, "ID_DETAILS"):
            return jsonify(result)
        return jsonify({"description": "Data cannot be inserted into the database"}), 401
    except Exception as error:
        logging.error("An error occurred. Id cannot be generated: %s", str(error))
        return str(error), 500


@id_bp.route("/getId", methods=["GET"])
@swag_from(swagger_doc("get_id.yaml"))
@require_member()
def getId():
    ID_NAME = request.args.get("ID_NAME")
    EXTENSION = request.args.get("EXTENSION")
    CURRENT_CLIENT = g.client_id
    try:
        key = file_key(ID_NAME)
        if EXTENSION == "pdf":
            downloadFile(bucket, allIdPdfPath + "/" + CURRENT_CLIENT, key + ".pdf")
            file = allIdPdfPath + "/" + CURRENT_CLIENT + "/" + key + ".pdf"
            logging.info("File retrieved: %s", file)
            return send_file(file, mimetype="application/pdf")
        elif EXTENSION == "img":
            downloadFile(bucket, allIdImgPath + "/" + CURRENT_CLIENT, key + ".png")
            file = allIdImgPath + "/" + CURRENT_CLIENT + "/" + key + ".png"
            logging.info("File retrieved: %s", file)
            return send_file(file, mimetype="image/png")
        logging.warning("Invalid extension or filename: %s, %s", EXTENSION, ID_NAME)
        return "Invalid extension or filename"
    except Exception as e:
        logging.error("An error occurred while retrieving file: %s", str(e))
        return "File Not Found", 404


@id_bp.route("/idCards", methods=["GET"])
@require_member()
def list_id_cards():
    """List this client's ID cards for the ID cards page. STATUS is null if a card can't be verified."""
    from dataHandling import configureMySQL
    try:
        db = configureMySQL()
        cur = db.cursor()
        cur.execute(
            "SELECT d.ID_NAME, d.CREATED_ON, MIN(v.STATUS) FROM ID_DETAILS d "
            "LEFT JOIN CERTIFICATE_VERIFY v ON v.CLIENT_ID = d.ORG_ID "
            "AND v.RECIPIENT_NAME = d.ID_NAME AND v.CERT_UID LIKE %s "
            "WHERE d.ORG_ID=%s GROUP BY d.ID, d.ID_NAME, d.CREATED_ON ORDER BY d.CREATED_ON DESC",
            (verification.ID_CARD_PREFIX + "%", g.org_id),
        )
        rows = cur.fetchall()
        return jsonify({
            "status": "Success",
            "ID_CARDS": [{"ID_NAME": r[0], "CREATED_ON": str(r[1]), "STATUS": r[2]} for r in rows],
        })
    except Exception as error:
        return jsonify({"description": "Failed to list ID cards", "error": str(error)}), 500


def _set_status(status):
    name = (request.get_json() or {}).get("ID_NAME")
    try:
        if not verification.set_id_card_status(g.org_id, name, status):
            return jsonify({"description": "This ID card has no verification record"}), 404
        return jsonify({"status": "Success", "ID_NAME": name, "STATUS": status})
    except Exception as error:
        logging.error("ID card status change failed: %s", error)
        return jsonify({"description": "Failed to update the ID card"}), 500


@id_bp.route("/revokeId", methods=["POST"])
@require_member()
def revoke_id():
    return _set_status("REVOKED")


@id_bp.route("/reinstateId", methods=["POST"])
@require_member()
def reinstate_id():
    return _set_status("VALID")


@id_bp.route("/deleteId", methods=["POST"])
@require_member()
def delete_id():
    name = (request.get_json() or {}).get("ID_NAME")
    try:
        if not delete_card(name, g.org_id):
            return jsonify({"description": "ID card not found"}), 404
        return jsonify({"status": "Success", "ID_NAME": name})
    except Exception as error:
        logging.error("ID card delete failed: %s", error)
        return jsonify({"description": "Failed to delete the ID card. Try again."}), 500


@id_bp.route("/getAllId", methods=["GET"])
@swag_from(swagger_doc("get_AllId.yaml"))
@require_member()
def getAllId():
    try:
        return jsonify({"base64_data_list": getAllFile("ID_DETAILS", g.org_id)})
    except Exception as error:
        return jsonify({"description": "Failed to retrieve files", "error": str(error)}), 500
