
from django.urls import path
from . import views
from . import db_check
from rest_framework_simplejwt.views import TokenRefreshView

urlpatterns = [

    # DATABASE CHECK
    path('db-check/', db_check.database_check, name='db_check'),

    # HOME
    path('', views.home, name='home'),

    # PUBLIC MOVIES (HOMEPAGE POSTERS)
    path('movies/', views.public_movies, name='public_movies'),

    # AUTHENTICATION
    path('register/', views.register, name='register'),
    path('login/', views.login, name='login'),
    path('profile/', views.profile, name='profile'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),

    # ADMIN MOVIE MANAGEMENT
    path('admin/movies/', views.admin_movies, name='admin_movies'),
    path('admin/movies/add/', views.admin_add_movie, name='admin_add_movie'),
    path('admin/movies/test-poster/', views.admin_test_movie_poster, name='admin_test_movie_poster'),
    path('admin/movies/<int:movie_id>/', views.admin_edit_movie, name='admin_edit_movie'),
    path('admin/movies/<int:movie_id>/delete/', views.admin_delete_movie, name='admin_delete_movie'),

    # THEATRES
    path('theatres/', views.theatres, name='theatres'),
    path('select-theatre/', views.select_theatre, name='select_theatre'),

    # SHOWS AND SEATS
    path('shows/', views.shows, name='shows'),
    path('seats/', views.seats, name='seats'),

    # BOOKING
    path('create-booking/', views.create_booking, name='create_booking'),

    # PAYMENT
    path('create-payment/', views.create_payment, name='create_payment'),
    path('verify-payment/', views.verify_payment, name='verify_payment'),
    path('payment-status/', views.payment_status, name='payment_status'),

    # QR TICKET
    path('create-ticket-link/', views.create_ticket_link, name='create_ticket_link'),
    path('public-ticket/<str:token>/', views.public_ticket, name='public_ticket'),
]
