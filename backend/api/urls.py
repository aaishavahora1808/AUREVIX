
from django.urls import path
from . import views
from rest_framework_simplejwt.views import TokenRefreshView

urlpatterns = [

    # HOME
    path('', views.home, name='home'),

    # PUBLIC MOVIES
    path('movies/', views.public_movies, name='public_movies'),

    # AUTHENTICATION
    path('register/', views.register, name='register'),
    path('login/', views.login, name='login'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),

    # PROFILE
    path('profile/', views.profile, name='profile'),

    # THEATRES
    path('theatres/', views.theatres, name='theatres'),
    path('select-theatre/', views.select_theatre, name='select_theatre'),

    # SHOWS
    path('shows/', views.shows, name='shows'),

    # SEATS
    path('seats/', views.seats, name='seats'),

    # BOOKINGS
    path('create-booking/', views.create_booking, name='create_booking_frontend'),
    path('bookings/create/', views.create_booking, name='create_booking'),

    # PAYMENTS
    path('payments/create/', views.create_payment, name='create_payment'),
    path('payments/verify/', views.verify_payment, name='verify_payment'),
    path('payments/status/', views.payment_status, name='payment_status'),

    # TICKETS
    path('tickets/create-link/', views.create_ticket_link, name='create_ticket_link'),
    path('tickets/public/<str:token>/', views.public_ticket, name='public_ticket'),

    # ADMIN MOVIE MANAGEMENT
    path('admin/movies/', views.admin_movies, name='admin_movies'),
    path('admin/movies/add/', views.admin_add_movie, name='admin_add_movie'),
    path('admin/movies/test-poster/', views.admin_test_movie_poster, name='admin_test_movie_poster'),
    path('admin/movies/<int:movie_id>/', views.admin_edit_movie, name='admin_edit_movie'),
    path('admin/movies/<int:movie_id>/delete/', views.admin_delete_movie, name='admin_delete_movie'),
]
