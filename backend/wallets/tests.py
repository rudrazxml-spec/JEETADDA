from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework import status
from rest_framework.test import APITestCase

from wallets.models import Currency, Transaction, Wallet


class TestInrPaymentsApi(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.user = user_model.objects.create_user(
            email='wallet-test@example.com',
            username='wallettest',
            password='SecretPass123!',
            is_verified=True,
        )
        self.client.force_authenticate(user=self.user)

    def test_manual_inr_deposit_credits_wallet(self):
        receipt = SimpleUploadedFile('slip.jpg', b'fake-image-content', content_type='image/jpeg')

        response = self.client.post(
            '/api/wallets/deposit/manual-inr/',
            {
                'method': 'gpay',
                'utr': 'UTR123456',
                'amount_inr': '500.00',
                'receipt': receipt,
            },
            format='multipart',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        wallet = Wallet.objects.select_related('currency').get(user=self.user, currency__code='INR')
        self.assertEqual(wallet.balance, Decimal('500.00'))

        tx = Transaction.objects.get(id=response.data['id'])
        self.assertEqual(tx.type, Transaction.Type.DEPOSIT)
        self.assertEqual(tx.status, Transaction.Status.COMPLETED)

    def test_inr_withdraw_creates_pending_transaction(self):
        currency, _ = Currency.objects.get_or_create(
            code='INR',
            defaults={'name': 'Indian Rupee', 'is_crypto': False, 'decimals': 2},
        )
        Wallet.objects.get_or_create(
            user=self.user,
            currency=currency,
            defaults={'balance': Decimal('1000.00')},
        )
        wallet = Wallet.objects.get(user=self.user, currency=currency)
        wallet.balance = Decimal('1000.00')
        wallet.save(update_fields=['balance'])

        response = self.client.post(
            '/api/wallets/withdraw/inr/',
            {
                'amount_inr': '250.00',
                'bank_name': 'SVC CO-OPERATIVE BANK LTD',
                'account_holder': 'MAHESH SONU',
                'account_number': '300003000092891',
                'ifsc': 'SVCB0000202',
                'withdraw_password': 'SecretPass123!',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        wallet.refresh_from_db()
        self.assertEqual(wallet.balance, Decimal('750.00'))

        tx = Transaction.objects.get(id=response.data['id'])
        self.assertEqual(tx.status, Transaction.Status.PENDING)
        self.assertEqual(tx.type, Transaction.Type.WITHDRAWAL)
