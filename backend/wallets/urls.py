from django.urls import path

from . import views

urlpatterns = [
    path('balances/', views.balances),
    path('transactions/', views.transactions),
    path('deposit/crypto/', views.deposit_crypto),
    path('deposit/fiat/', views.deposit_fiat),
    path('deposit/manual-inr/', views.deposit_manual_inr),
    path('withdraw/', views.withdraw),
    path('withdraw/inr/', views.withdraw_inr),
    path('vault/move/', views.vault_move_view),
]
