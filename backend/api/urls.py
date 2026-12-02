
from django.urls import path
from . import views
from rest_framework_simplejwt.views import TokenRefreshView

urlpatterns = [

    # HOME
    path('', views.home, name='home'),

    # AUTHENTICATION
    path('register/', views.register, name='register'),
    path('login/', views.login, name='login'),
    path('profile/', views.profile, name='profile'),

    # JWT TOKEN REFRESH
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),

    # THEATRES
    path('theatres/', views.theatres, name='theatres'),
    path('select-theatre/', views.select_theatre, name='select_theatre'),

    # SHOWS
    path('shows/', views.shows, name='shows'),

    # SEATS
    path('seats/', views.seats, name='seats'),

    # BOOKING
    path('create-booking/', views.create_booking, name='create_booking'),

    # PAYMENT
    path('create-payment/', views.create_payment, name='create_payment'),
    path('verify-payment/', views.verify_payment, name='verify_payment'),
    path('payment-status/', views.payment_status, name='payment_status'),

]
