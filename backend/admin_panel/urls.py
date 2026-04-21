from django.urls import path

from . import views

urlpatterns = [
    path("summary/", views.admin_summary),
    # deposits
    path("deposits/manual/pending/", views.pending_manual_deposits),
    path("deposits/manual/<int:tx_id>/approve/", views.approve_manual_deposit),
    path("deposits/manual/<int:tx_id>/reject/", views.reject_manual_deposit),
    # users
    path("users/all/", views.admin_all_users),
    path("users/verified/", views.admin_verified_users),
    # withdrawals
    path("withdrawals/pending/", views.pending_withdrawals),
    path("withdrawals/<int:tx_id>/approve/", views.approve_withdrawal),
    path("withdrawals/<int:tx_id>/reject/", views.reject_withdrawal),
]
