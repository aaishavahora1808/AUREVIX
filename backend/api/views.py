
from django.http import JsonResponse
from django.contrib.auth.hashers import check_password
from django.utils import timezone

from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated

from rest_framework_simplejwt.tokens import RefreshToken

from .serializers import RegisterSerializer
from .models import User, Theatre, TheatreSelection


# HOME API
def home(request):
    return JsonResponse({
        'message': 'AURAVIX API is working!'
    })


# REGISTER API
@api_view(['POST'])
def register(request):

    serializer = RegisterSerializer(data=request.data)

    if serializer.is_valid():

        user = serializer.save()

        return Response({
            'success': True,
            'message': 'Account created successfully!',
            'user': {
                'UserID': user.UserID,
                'FullName': user.FullName,
                'Email': user.Email,
                'Phone': user.Phone
            }
        }, status=status.HTTP_201_CREATED)

    return Response({
        'success': False,
        'errors': serializer.errors
    }, status=status.HTTP_400_BAD_REQUEST)


# LOGIN API WITH JWT TOKEN
@api_view(['POST'])
def login(request):

    email = request.data.get('Email')
    password = request.data.get('Password')

    if not email or not password:
        return Response({
            'success': False,
            'message': 'Email and Password are required.'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:
        user = User.objects.get(Email__iexact=email)

    except User.DoesNotExist:
        return Response({
            'success': False,
            'message': 'Invalid email or password.'
        }, status=status.HTTP_401_UNAUTHORIZED)

    if check_password(password, user.Password):

        refresh = RefreshToken()

        refresh['UserID'] = user.UserID
        refresh['Email'] = user.Email

        access = refresh.access_token

        return Response({
            'success': True,
            'message': 'Login successful!',

            'tokens': {
                'refresh': str(refresh),
                'access': str(access)
            },

            'user': {
                'UserID': user.UserID,
                'FullName': user.FullName,
                'Email': user.Email,
                'Phone': user.Phone
            }
        }, status=status.HTTP_200_OK)

    return Response({
        'success': False,
        'message': 'Invalid email or password.'
    }, status=status.HTTP_401_UNAUTHORIZED)


# PROTECTED PROFILE API
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def profile(request):

    user = request.user

    return Response({
        'success': True,
        'message': 'Profile fetched successfully!',

        'user': {
            'UserID': user.UserID,
            'FullName': user.FullName,
            'Email': user.Email,
            'Phone': user.Phone
        }
    }, status=status.HTTP_200_OK)


# THEATRES API
@api_view(['GET'])
def theatres(request):

    city = request.query_params.get('city')

    theatre_list = Theatre.objects.all().order_by('TheatreName')

    if city:
        theatre_list = theatre_list.filter(City__iexact=city)

    data = []

    for theatre in theatre_list:
        data.append({
            'TheatreID': theatre.TheatreID,
            'TheatreName': theatre.TheatreName,
            'City': theatre.City,
            'Address': theatre.Address,
            'Phone': theatre.Phone
        })

    return Response({
        'success': True,
        'count': len(data),
        'theatres': data
    }, status=status.HTTP_200_OK)


# THEATRE SELECTION API
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def select_theatre(request):

    theatre_id = request.data.get('TheatreID')
    movie_name = request.data.get('MovieName')

    if not theatre_id or not movie_name:
        return Response({
            'success': False,
            'message': 'TheatreID and MovieName are required.'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:
        theatre = Theatre.objects.get(TheatreID=theatre_id)

    except Theatre.DoesNotExist:
        return Response({
            'success': False,
            'message': 'Theatre not found.'
        }, status=status.HTTP_404_NOT_FOUND)

    try:
        selection = TheatreSelection.objects.create(
            User=request.user,
            Theatre=theatre,
            MovieName=movie_name,
            SelectedAt=timezone.now()
        )

        return Response({
            'success': True,
            'message': 'Theatre selected successfully!',
            'selection': {
                'SelectionID': selection.SelectionID,
                'UserID': request.user.UserID,
                'TheatreID': theatre.TheatreID,
                'TheatreName': theatre.TheatreName,
                'MovieName': selection.MovieName,
                'SelectedAt': selection.SelectedAt
            }
        }, status=status.HTTP_201_CREATED)

    except Exception as e:
        return Response({
            'success': False,
            'message': 'Unable to save theatre selection.',
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
