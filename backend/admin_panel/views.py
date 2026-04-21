from django.db import transaction as db_transaction
from django.db.models import Prefetch, Sum
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

from users.models import User
from wallets.models import Transaction, Wallet, PendingDeposit


def _serialize_user(user) -> dict:
    inr_balance = "0"
    for w in user.wallets.all():
        if w.currency.code == "INR":
            inr_balance = str(w.balance)
            break
    return {
        "id": user.id,
        "email": user.email,
        "username": user.username,
        "is_verified": user.is_verified,
        "kyc_status": user.kyc_status,
        "date_joined": user.date_joined.isoformat() if user.date_joined else None,
        "inr_balance": inr_balance,
    }


def _serialize_deposit(tx: Transaction) -> dict:
    metadata = tx.metadata or {}
    return {
        "id": tx.id,
        "reference_id": tx.reference_id,
        "amount": str(tx.amount),
        "status": tx.status,
        "created_at": tx.created_at,
        "currency": tx.wallet.currency.code,
        "user": {
            "id": tx.wallet.user_id,
            "email": tx.wallet.user.email,
            "username": tx.wallet.user.username,
        },
        "metadata": {
            "utr": metadata.get("utr"),
            "method": metadata.get("method"),
            "receipt_path": metadata.get("receipt_path"),
        },
    }


@api_view(["GET"])
@permission_classes([IsAdminUser])
def admin_summary(request):
    pending_deposit_count = Transaction.objects.filter(
        type=Transaction.Type.DEPOSIT,
        status=Transaction.Status.PENDING,
        metadata__gateway="manual",
    ).count()
    pending_withdrawal_count = Transaction.objects.filter(
        type=Transaction.Type.WITHDRAWAL,
        status=Transaction.Status.PENDING,
    ).count()

    inr_wallet_total = Wallet.objects.filter(
        currency__code="INR"
    ).aggregate(total=Sum("balance"))["total"] or 0

    stats = {
        "users_total": User.objects.count(),
        "users_verified": User.objects.filter(is_verified=True).count(),
        "pending_deposits": pending_deposit_count,
        "pending_withdrawals": pending_withdrawal_count,
        "inr_wallet_total": str(inr_wallet_total),
    }
    return Response(stats)


@api_view(["GET"])
@permission_classes([IsAdminUser])
def pending_manual_deposits(request):
    qs = (
        Transaction.objects.filter(
            type=Transaction.Type.DEPOSIT,
            status=Transaction.Status.PENDING,
            metadata__gateway="manual",
        )
        .select_related("wallet__user", "wallet__currency")
        .order_by("created_at")
    )
    return Response([_serialize_deposit(tx) for tx in qs])


@api_view(["POST"])
@permission_classes([IsAdminUser])
def approve_manual_deposit(request, tx_id: int):
    note = str(request.data.get("note", "")).strip()

    with db_transaction.atomic():
        tx = (
            Transaction.objects.select_for_update()
            .select_related("wallet", "wallet__user")
            .filter(
                id=tx_id,
                type=Transaction.Type.DEPOSIT,
                status=Transaction.Status.PENDING,
                metadata__gateway="manual",
            )
            .first()
        )
        if not tx:
            return Response(
                {"detail": "Pending manual deposit not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        wallet = Wallet.objects.select_for_update().get(pk=tx.wallet_id)
        wallet.balance += tx.amount
        wallet.save(update_fields=["balance", "updated_at"])

        metadata = tx.metadata or {}
        metadata["admin_approved_by"] = request.user.email
        if note:
            metadata["admin_note"] = note

        tx.balance_after = wallet.balance
        tx.status = Transaction.Status.COMPLETED
        tx.metadata = metadata
        tx.save(update_fields=["balance_after", "status", "metadata"])

        PendingDeposit.objects.filter(reference_id=tx.reference_id, status="PENDING").update(status="COMPLETED")

        # Mark user as verified on first confirmed deposit
        user = tx.wallet.user
        if not user.is_verified:
            user.is_verified = True
            user.save(update_fields=["is_verified"])

    return Response({"detail": "Deposit approved and wallet credited.", "transaction_id": tx.id})


@api_view(["POST"])
@permission_classes([IsAdminUser])
def reject_manual_deposit(request, tx_id: int):
    note = str(request.data.get("note", "")).strip()

    with db_transaction.atomic():
        tx = (
            Transaction.objects.select_for_update()
            .select_related("wallet", "wallet__user")
            .filter(
                id=tx_id,
                type=Transaction.Type.DEPOSIT,
                status=Transaction.Status.PENDING,
                metadata__gateway="manual",
            )
            .first()
        )
        if not tx:
            return Response(
                {"detail": "Pending manual deposit not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        metadata = tx.metadata or {}
        metadata["admin_rejected_by"] = request.user.email
        if note:
            metadata["admin_note"] = note

        tx.status = Transaction.Status.FAILED
        tx.metadata = metadata
        tx.save(update_fields=["status", "metadata"])

        PendingDeposit.objects.filter(reference_id=tx.reference_id, status="PENDING").update(status="FAILED")

    return Response({"detail": "Deposit rejected.", "transaction_id": tx.id})


# ── User list endpoints ───────────────────────────────────────────────────────

@api_view(["GET"])
@permission_classes([IsAdminUser])
def admin_all_users(request):
    wallet_qs = Wallet.objects.select_related("currency")
    users = (
        User.objects.prefetch_related(Prefetch("wallets", queryset=wallet_qs))
        .order_by("-date_joined")
    )
    return Response([_serialize_user(u) for u in users])


@api_view(["GET"])
@permission_classes([IsAdminUser])
def admin_verified_users(request):
    wallet_qs = Wallet.objects.select_related("currency")
    users = (
        User.objects.filter(is_verified=True)
        .prefetch_related(Prefetch("wallets", queryset=wallet_qs))
        .order_by("-date_joined")
    )
    return Response([_serialize_user(u) for u in users])


# ── Withdrawal management ─────────────────────────────────────────────────────

def _serialize_withdrawal(tx: Transaction) -> dict:
    metadata = tx.metadata or {}
    return {
        "id": tx.id,
        "reference_id": tx.reference_id,
        "amount": str(abs(tx.amount)),
        "status": tx.status,
        "created_at": tx.created_at,
        "currency": tx.wallet.currency.code,
        "user": {
            "id": tx.wallet.user_id,
            "email": tx.wallet.user.email,
            "username": tx.wallet.user.username,
        },
        "metadata": {
            "bank_name": metadata.get("bank_name"),
            "account_holder": metadata.get("account_holder"),
            "account_number": metadata.get("account_number"),
            "ifsc": metadata.get("ifsc"),
            "destination_address": metadata.get("destination_address"),
        },
    }


@api_view(["GET"])
@permission_classes([IsAdminUser])
def pending_withdrawals(request):
    qs = (
        Transaction.objects.filter(
            type=Transaction.Type.WITHDRAWAL,
            status=Transaction.Status.PENDING,
        )
        .select_related("wallet__user", "wallet__currency")
        .order_by("created_at")
    )
    return Response([_serialize_withdrawal(tx) for tx in qs])


@api_view(["POST"])
@permission_classes([IsAdminUser])
def approve_withdrawal(request, tx_id: int):
    note = str(request.data.get("note", "")).strip()
    with db_transaction.atomic():
        tx = (
            Transaction.objects.select_for_update()
            .select_related("wallet", "wallet__user")
            .filter(id=tx_id, type=Transaction.Type.WITHDRAWAL, status=Transaction.Status.PENDING)
            .first()
        )
        if not tx:
            return Response({"detail": "Pending withdrawal not found."}, status=status.HTTP_404_NOT_FOUND)

        metadata = tx.metadata or {}
        metadata["admin_approved_by"] = request.user.email
        if note:
            metadata["admin_note"] = note
        tx.status = Transaction.Status.COMPLETED
        tx.metadata = metadata
        tx.save(update_fields=["status", "metadata"])

    return Response({"detail": "Withdrawal approved.", "transaction_id": tx.id})


@api_view(["POST"])
@permission_classes([IsAdminUser])
def reject_withdrawal(request, tx_id: int):
    note = str(request.data.get("note", "")).strip()
    with db_transaction.atomic():
        tx = (
            Transaction.objects.select_for_update()
            .select_related("wallet", "wallet__user")
            .filter(id=tx_id, type=Transaction.Type.WITHDRAWAL, status=Transaction.Status.PENDING)
            .first()
        )
        if not tx:
            return Response({"detail": "Pending withdrawal not found."}, status=status.HTTP_404_NOT_FOUND)

        # Refund the deducted balance
        wallet = Wallet.objects.select_for_update().get(pk=tx.wallet_id)
        wallet.balance += abs(tx.amount)
        wallet.save(update_fields=["balance", "updated_at"])

        metadata = tx.metadata or {}
        metadata["admin_rejected_by"] = request.user.email
        if note:
            metadata["admin_note"] = note
        tx.status = Transaction.Status.FAILED
        tx.metadata = metadata
        tx.save(update_fields=["status", "metadata"])

    return Response({"detail": "Withdrawal rejected and balance refunded.", "transaction_id": tx.id})
