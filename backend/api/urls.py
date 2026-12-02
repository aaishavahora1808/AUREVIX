
from django.urls import path
from . import views

urlpatterns = [

    # HOME API
    path('', views.home, name='home'),

    # REGISTER API
    path('register/', views.register, name='register'),

    # LOGIN API
    path('login/', views.login, name='login'),

    # PROTECTED PROFILE API
    path('profile/', views.profile, name='profile'),

    # THEATRES API
    path('theatres/', views.theatres, name='theatres'),

    # THEATRE SELECTION API
    path('select-theatre/', views.select_theatre, name='select_theatre'),

]
