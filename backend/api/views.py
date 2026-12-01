
from django.http import JsonResponse
from django.contrib.auth.hashers import check_password

from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from rest_framework_simplejwt.tokens import RefreshToken

from .serializers import RegisterSerializer
from .models import User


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

        # Generate JWT Tokens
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
