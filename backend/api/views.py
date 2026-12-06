
import requests
import re
import unicodedata
from urllib.parse import quote

from django.http import JsonResponse
from django.contrib.auth.hashers import check_password
from django.utils import timezone
from django.shortcuts import get_object_or_404
from django.core import signing
from datetime import date, timedelta
import uuid

from django.db import transaction
from django.db.models import Q

from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated, BasePermission

from rest_framework_simplejwt.tokens import RefreshToken

from .serializers import RegisterSerializer

from .models import (
    User,
    Theatre,
    TheatreSelection,
    Movie,
    Screen,
    Show,
    Seat,
    Booking,
    BookingSeat,
    Payment
)


# ==========================================
# ADMIN PERMISSION
# ==========================================

class IsAdmin(BasePermission):

    def has_permission(self, request, view):

        return (
            request.user
            and request.user.is_authenticated
            and getattr(request.user, 'Role', 'User') == 'Admin'
        )


# ==========================================
# HOME API
# ==========================================

def home(request):

    return JsonResponse({
        'message': 'AUREVIX API is working!'
    })


# ==========================================
# MOVIE DATA HELPER
# ==========================================

def movie_management_data(movie):

    return {
        'MovieID': movie.MovieID,
        'MovieName': movie.MovieName,
        'Category': movie.Category,
        'Genre': movie.Genre,
        'Duration': movie.Duration,
        'ReleaseDate': (
            movie.ReleaseDate.strftime('%Y-%m-%d')
            if movie.ReleaseDate else None
        ),
        'Year': (
            str(movie.ReleaseDate.year)
            if movie.ReleaseDate else ''
        ),
        'Language': movie.Language,
        'Poster': movie.Poster,
        'Description': movie.Description
    }


# ==========================================
# PUBLIC MOVIES API - HOMEPAGE
# ==========================================

@api_view(['GET'])
def public_movies(request):

    try:

        movie_list = Movie.objects.all().order_by('MovieID')

        data = [
            movie_management_data(movie)
            for movie in movie_list
        ]

        return Response({
            'success': True,
            'count': len(data),
            'movies': data
        }, status=status.HTTP_200_OK)

    except Exception as e:

        return Response({
            'success': False,
            'message': 'Unable to fetch movies.',
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ==========================================
# REGISTER API
# ==========================================

@api_view(['POST'])
def register(request):

    serializer = RegisterSerializer(data=request.data)

    if serializer.is_valid():

        try:

            user = serializer.save(Role='User')

            return Response({
                'success': True,
                'message': 'Account created successfully!',
                'user': {
                    'UserID': user.UserID,
                    'FullName': user.FullName,
                    'Email': user.Email,
                    'Phone': user.Phone,
                    'Role': user.Role
                }
            }, status=status.HTTP_201_CREATED)

        except Exception as e:

            return Response({
                'success': False,
                'message': 'Unable to create account.',
                'error': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    return Response({
        'success': False,
        'errors': serializer.errors
    }, status=status.HTTP_400_BAD_REQUEST)


# ==========================================
# LOGIN API WITH JWT TOKEN
# ==========================================

@api_view(['POST'])
def login(request):

    email = request.data.get('Email') or request.data.get('email')
    password = request.data.get('Password') or request.data.get('password')

    if not email or not password:

        return Response({
            'success': False,
            'message': 'Email and Password are required.'
        }, status=status.HTTP_400_BAD_REQUEST)

    email = str(email).strip()

    try:

        user = User.objects.get(Email__iexact=email)

    except User.DoesNotExist:

        return Response({
            'success': False,
            'message': 'Invalid email or password.'
        }, status=status.HTTP_401_UNAUTHORIZED)

    except User.MultipleObjectsReturned:

        return Response({
            'success': False,
            'message': 'Multiple accounts found with this email. Please contact the administrator.'
        }, status=status.HTTP_409_CONFLICT)

    try:

        password_is_valid = check_password(
            str(password),
            user.Password
        )

    except (TypeError, ValueError):

        password_is_valid = False

    if not password_is_valid:

        return Response({
            'success': False,
            'message': 'Invalid email or password.'
        }, status=status.HTTP_401_UNAUTHORIZED)

    try:

        # Create refresh token manually because AUREVIX
        # uses its own User model with UserID as primary key.

        refresh = RefreshToken()

        refresh['UserID'] = user.UserID
        refresh['Email'] = user.Email
        refresh['Role'] = user.Role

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
                'Phone': user.Phone,
                'Role': user.Role
            }
        }, status=status.HTTP_200_OK)

    except Exception as e:

        return Response({
            'success': False,
            'message': 'Unable to generate login token.',
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ==========================================
# PROFILE API - GET / UPDATE
# ==========================================

@api_view(['GET', 'PUT', 'PATCH'])
@permission_classes([IsAuthenticated])
def profile(request):

    user = request.user

    if request.method in ['PUT', 'PATCH']:

        full_name = request.data.get('FullName', user.FullName)
        email = request.data.get('Email', user.Email)
        phone = request.data.get('Phone', user.Phone)

        if not full_name or not str(full_name).strip():

            return Response({
                'success': False,
                'message': 'Full name is required.'
            }, status=status.HTTP_400_BAD_REQUEST)

        if not email or not str(email).strip():

            return Response({
                'success': False,
                'message': 'Email is required.'
            }, status=status.HTTP_400_BAD_REQUEST)

        full_name = str(full_name).strip()
        email = str(email).strip()
        phone = str(phone or '').strip()

        if User.objects.filter(
            Email__iexact=email
        ).exclude(
            UserID=user.UserID
        ).exists():

            return Response({
                'success': False,
                'message': 'This email is already registered.'
            }, status=status.HTTP_400_BAD_REQUEST)

        try:

            user.FullName = full_name
            user.Email = email
            user.Phone = phone

            user.save(update_fields=[
                'FullName',
                'Email',
                'Phone'
            ])

        except Exception as e:

            return Response({
                'success': False,
                'message': 'Unable to update profile.',
                'error': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    return Response({
        'success': True,
        'message': (
            'Profile fetched successfully!'
            if request.method == 'GET'
            else 'Profile updated successfully!'
        ),
        'user': {
            'UserID': user.UserID,
            'FullName': user.FullName,
            'Email': user.Email,
            'Phone': user.Phone,
            'Role': user.Role
        }
    }, status=status.HTTP_200_OK)


# ==========================================
# MOVIE VALIDATION HELPER
# ==========================================

def validate_movie_details(data, existing_movie=None):

    movie_name = data.get(
        'MovieName',
        existing_movie.MovieName if existing_movie else ''
    )

    category = data.get(
        'Category',
        existing_movie.Category if existing_movie else ''
    )

    genre = data.get(
        'Genre',
        existing_movie.Genre if existing_movie else ''
    )

    language = data.get(
        'Language',
        existing_movie.Language if existing_movie else ''
    )

    duration = data.get(
        'Duration',
        existing_movie.Duration if existing_movie else ''
    )

    description = data.get(
        'Description',
        existing_movie.Description if existing_movie else ''
    )

    if existing_movie:

        default_year = (
            str(existing_movie.ReleaseDate.year)
            if existing_movie.ReleaseDate else ''
        )

    else:

        default_year = ''

    year = data.get(
        'Year',
        data.get('year', default_year)
    )

    required_fields = {
        'MovieName': movie_name,
        'Category': category,
        'Genre': genre,
        'Language': language,
        'Duration': duration,
        'Year': year,
        'Description': description
    }

    for field_name, field_value in required_fields.items():

        if field_value is None or not str(field_value).strip():

            return None, {
                'success': False,
                'message': f'{field_name} is required.'
            }

    movie_name = str(movie_name).strip()
    category = str(category).strip()
    genre = str(genre).strip()
    language = str(language).strip()
    description = str(description).strip()

    try:

        year = int(year)

        if year < 1888 or year > 9999:
            raise ValueError

    except (ValueError, TypeError):

        return None, {
            'success': False,
            'message': 'Please enter a valid movie year.'
        }

    try:

        duration = int(duration)

        if duration <= 0:
            raise ValueError

    except (ValueError, TypeError):

        return None, {
            'success': False,
            'message': 'Duration must be a positive number of minutes.'
        }

    poster = data.get(
        'Poster',
        existing_movie.Poster if existing_movie else ''
    )

    poster = str(poster or '').strip()

    if len(poster) > 255:

        return None, {
            'success': False,
            'message': 'Poster URL cannot exceed 255 characters.'
        }

    # Preserve the existing release date when year is unchanged.

    if (
        existing_movie
        and existing_movie.ReleaseDate
        and existing_movie.ReleaseDate.year == year
    ):

        release_date = existing_movie.ReleaseDate

    else:

        release_date = date(year, 1, 1)

    return {
        'MovieName': movie_name,
        'Category': category,
        'Genre': genre,
        'Language': language,
        'Duration': duration,
        'ReleaseDate': release_date,
        'Description': description,
        'Poster': poster or None
    }, None


# ==========================================
# ADMIN MOVIE MANAGEMENT
# ==========================================

@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdmin])
def admin_movies(request):

    try:

        movie_list = Movie.objects.all().order_by('MovieID')

        data = [
            movie_management_data(movie)
            for movie in movie_list
        ]

        return Response({
            'success': True,
            'count': len(data),
            'movies': data
        }, status=status.HTTP_200_OK)

    except Exception as e:

        return Response({
            'success': False,
            'message': 'Unable to fetch admin movies.',
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ==========================================
# ADMIN - ADD MOVIE
# ==========================================

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdmin])
def admin_add_movie(request):

    movie_data, validation_error = validate_movie_details(
        request.data
    )

    if validation_error:

        return Response(
            validation_error,
            status=status.HTTP_400_BAD_REQUEST
        )

    movie_name = movie_data['MovieName']

    if Movie.objects.filter(MovieName__iexact=movie_name).exists():

        return Response({
            'success': False,
            'message': 'This movie already exists.'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:

        movie = Movie.objects.create(
            MovieName=movie_data['MovieName'],
            Category=movie_data['Category'],
            Genre=movie_data['Genre'],
            Language=movie_data['Language'],
            Duration=movie_data['Duration'],
            ReleaseDate=movie_data['ReleaseDate'],
            Description=movie_data['Description'],
            Poster=movie_data['Poster']
        )

        return Response({
            'success': True,
            'message': 'Movie added successfully!',
            'movie': movie_management_data(movie)
        }, status=status.HTTP_201_CREATED)

    except Exception as e:

        return Response({
            'success': False,
            'message': 'Unable to add movie.',
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ==========================================
# ADMIN - EDIT MOVIE
# ==========================================

@api_view(['PUT', 'PATCH'])
@permission_classes([IsAuthenticated, IsAdmin])
def admin_edit_movie(request, movie_id):

    movie = get_object_or_404(
        Movie,
        MovieID=movie_id
    )

    movie_data, validation_error = validate_movie_details(
        request.data,
        existing_movie=movie
    )

    if validation_error:

        return Response(
            validation_error,
            status=status.HTTP_400_BAD_REQUEST
        )

    movie_name = movie_data['MovieName']

    duplicate = Movie.objects.filter(
        MovieName__iexact=movie_name
    ).exclude(
        MovieID=movie_id
    ).exists()

    if duplicate:

        return Response({
            'success': False,
            'message': 'Another movie with this name already exists.'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:

        movie.MovieName = movie_data['MovieName']
        movie.Category = movie_data['Category']
        movie.Genre = movie_data['Genre']
        movie.Language = movie_data['Language']
        movie.Duration = movie_data['Duration']
        movie.ReleaseDate = movie_data['ReleaseDate']
        movie.Description = movie_data['Description']
        movie.Poster = movie_data['Poster']

        movie.save(update_fields=[
            'MovieName',
            'Category',
            'Genre',
            'Language',
            'Duration',
            'ReleaseDate',
            'Description',
            'Poster'
        ])

        return Response({
            'success': True,
            'message': 'Movie updated successfully!',
            'movie': movie_management_data(movie)
        }, status=status.HTTP_200_OK)

    except Exception as e:

        return Response({
            'success': False,
            'message': 'Unable to update movie.',
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ==========================================
# ADMIN - DELETE MOVIE
# ==========================================

@api_view(['DELETE'])
@permission_classes([IsAuthenticated, IsAdmin])
def admin_delete_movie(request, movie_id):

    movie = get_object_or_404(Movie, MovieID=movie_id)

    if Show.objects.filter(Movie=movie).exists():

        return Response({
            'success': False,
            'message': 'This movie has shows. Remove its shows before deleting it.'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:

        movie.delete()

        return Response({
            'success': True,
            'message': 'Movie deleted successfully!'
        }, status=status.HTTP_200_OK)

    except Exception as e:

        return Response({
            'success': False,
            'message': 'Unable to delete movie.',
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ==========================================
# POSTER TITLE MATCHING HELPER
# ==========================================

def normalize_movie_title(title):

    title = str(title or '').strip().lower()

    title = unicodedata.normalize('NFKD', title)
    title = title.encode('ascii', 'ignore').decode('ascii')

    title = re.sub(r'[^a-z0-9]', '', title)
    title = re.sub(r'(19|20)\d{2}$', '', title)

    return title


# Avatar and Avatar: The Way of Water are separate movies.

POSTER_TITLE_GROUPS = [

    [
        'Pushpa',
        'Pushpa: The Rise',
        'Pushpa: The Rise - Part 1'
    ],

    [
        'KGF Chapter 2',
        'K.G.F: Chapter 2',
        'KGF: Chapter 2',
        'K.G.F Chapter 2',
        'K.G.F: Chapter II',
        'KGF Chapter II'
    ],

    [
        'Avatar'
    ],

    [
        'Avatar: The Way of Water'
    ],

    [
        'Laapataa Ladies',
        'Lost Ladies'
    ],

    [
        'John Wick 4',
        'John Wick: Chapter 4',
        'John Wick: Chapter 4 - Parabellum'
    ],

    [
        'Veer-Zaara',
        'Veer Zaara'
    ],

    [
        'Chhello Divas',
        'Chhello Divas (2015)'
    ],

    [
        'Chhello Show',
        'Last Film Show'
    ],

    [
        'Pravaas',
        'Pravas'
    ],

    [
        'Dashera',
        'Dussehra',
        'Dusshera'
    ]
]


def get_poster_title_aliases(movie_name):

    normalized_name = normalize_movie_title(movie_name)

    for title_group in POSTER_TITLE_GROUPS:

        normalized_group = {
            normalize_movie_title(title)
            for title in title_group
        }

        if normalized_name in normalized_group:
            return title_group

    return [movie_name]


# ==========================================
# POSTER SEARCH HELPERS
# ==========================================

def get_poster_results(data):

    if isinstance(data, list):
        return data

    if not isinstance(data, dict):
        return []

    for key in ['metas', 'results', 'titles', 'd']:

        value = data.get(key)

        if isinstance(value, list):
            return value

    for key in ['data', 'result']:

        value = data.get(key)

        if isinstance(value, list):
            return value

        if isinstance(value, dict):

            results = get_poster_results(value)

            if results:
                return results

    return []


def get_poster_item_details(item):

    if not isinstance(item, dict):
        return '', '', '', ''

    title = (
        item.get('title')
        or item.get('name')
        or item.get('l')
        or ''
    )

    year = (
        item.get('year')
        or item.get('releaseYear')
        or item.get('y')
        or ''
    )

    poster = (
        item.get('poster')
        or item.get('image')
        or item.get('posterUrl')
        or item.get('imageUrl')
        or ''
    )

    imdb_id = (
        item.get('imdb_id')
        or item.get('imdbId')
        or item.get('imdbID')
        or ''
    )

    item_id = item.get('id')

    if not imdb_id and isinstance(item_id, str):

        if re.fullmatch(r'tt\d+', item_id):
            imdb_id = item_id

    image_data = item.get('i')

    if not poster and isinstance(image_data, dict):

        poster = (
            image_data.get('imageUrl')
            or image_data.get('url')
            or image_data.get('src')
            or ''
        )

    elif not poster and isinstance(image_data, str):

        poster = image_data

    return (
        str(title).strip(),
        str(year).strip(),
        str(poster or '').strip(),
        str(imdb_id).strip()
    )


# ==========================================
# VERIFY POSTER IMAGE URL
# ==========================================

def verify_poster_url(url):

    if not url:
        return False

    if not url.startswith(('https://', 'http://')):
        return False

    try:

        response = requests.get(
            url,
            timeout=15,
            stream=True,
            headers={
                'User-Agent': 'Mozilla/5.0 AUREVIX/1.0'
            }
        )

        content_type = response.headers.get(
            'Content-Type',
            ''
        ).lower()

        is_valid = (
            response.status_code == 200
            and 'image' in content_type
        )

        response.close()

        return is_valid

    except requests.RequestException:

        return False


# ==========================================
# BUILD SHORT POSTER URL USING IMDB ID
# ==========================================

def get_imdb_poster_url(imdb_id):

    if not imdb_id:
        return None

    imdb_id = str(imdb_id).strip()

    if not re.fullmatch(r'tt\d+', imdb_id):
        return None

    poster_url = (
        'https://api.streamx.qzz.io/'
        f'img/poster/medium/{imdb_id}/img'
    )

    if len(poster_url) > 255:
        return None

    if verify_poster_url(poster_url):
        return poster_url

    return None


# ==========================================
# SEARCH MOVIE POSTER
# ==========================================

def search_movie_poster(movie):

    aliases = get_poster_title_aliases(
        movie.MovieName
    )

    accepted_titles = {
        normalize_movie_title(title)
        for title in aliases
    }

    accepted_titles.add(
        normalize_movie_title(movie.MovieName)
    )

    category = str(movie.Category or '').lower()

    search_type = (
        'series'
        if any(word in category for word in [
            'tv',
            'show',
            'series',
            'web series'
        ])
        else 'movie'
    )

    search_terms = []

    for title in aliases:

        if title and title not in search_terms:
            search_terms.append(title)

    endpoints = [
        'https://api.streamx.qzz.io/search',
        'https://api.streamx.qzz.io/imdb/search'
    ]

    for search_term in search_terms:

        for endpoint in endpoints:

            try:

                params = {
                    'q': search_term
                }

                if endpoint == 'https://api.streamx.qzz.io/search':
                    params['type'] = search_type

                response = requests.get(
                    endpoint,
                    params=params,
                    timeout=20,
                    headers={
                        'User-Agent': 'Mozilla/5.0 AUREVIX/1.0'
                    }
                )

                response.raise_for_status()

                data = response.json()

                results = get_poster_results(data)

                for item in results:

                    (
                        result_title,
                        result_year,
                        poster_url,
                        imdb_id
                    ) = get_poster_item_details(item)

                    if not result_title:
                        continue

                    normalized_result = normalize_movie_title(
                        result_title
                    )

                    if normalized_result not in accepted_titles:
                        continue

                    movie_year = (
                        movie.ReleaseDate.year
                        if movie.ReleaseDate else None
                    )

                    if movie_year and result_year:

                        year_match = re.search(
                            r'(18|19|20)\d{2}',
                            str(result_year)
                        )

                        if year_match:

                            result_year_number = int(
                                year_match.group(0)
                            )

                            if result_year_number != movie_year:
                                continue

                    verified_poster = None

                    if imdb_id:

                        verified_poster = get_imdb_poster_url(
                            imdb_id
                        )

                    if not verified_poster and poster_url:

                        if len(poster_url) <= 255:

                            if verify_poster_url(poster_url):
                                verified_poster = poster_url

                    if not verified_poster:
                        continue

                    return {
                        'poster': verified_poster,
                        'matched_title': result_title,
                        'imdb_id': imdb_id,
                        'source': endpoint
                    }

            except (
                requests.RequestException,
                ValueError,
                TypeError
            ):

                continue

    return None


# ==========================================
# ADMIN - TEST AND SAVE MOVIE POSTER
# ==========================================

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdmin])
def admin_test_movie_poster(request):

    movie_name = str(
        request.data.get('MovieName', '')
    ).strip()

    if not movie_name:

        return Response({
            'success': False,
            'message': 'MovieName is required.'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:

        movie = Movie.objects.get(
            MovieName__iexact=movie_name
        )

    except Movie.DoesNotExist:

        return Response({
            'success': False,
            'message': f'{movie_name} not found in database.'
        }, status=status.HTTP_404_NOT_FOUND)

    try:

        result = search_movie_poster(movie)

        if not result:

            return Response({
                'success': False,
                'message': (
                    'No verified poster found. '
                    'Please check the movie title and release year.'
                ),
                'searchedMovie': movie.MovieName,
                'searchedTitles': get_poster_title_aliases(
                    movie.MovieName
                ),
                'movieYear': (
                    movie.ReleaseDate.year
                    if movie.ReleaseDate else None
                )
            }, status=status.HTTP_404_NOT_FOUND)

        movie.Poster = result['poster']

        movie.save(update_fields=['Poster'])

        return Response({
            'success': True,
            'message': 'Poster found and saved successfully!',
            'movie': movie.MovieName,
            'matchedTitle': result['matched_title'],
            'MovieID': movie.MovieID,
            'Poster': movie.Poster,
            'source': result['source'],
            'imdbID': result['imdb_id'],
            'urlLength': len(movie.Poster)
        }, status=status.HTTP_200_OK)

    except Exception as error:

        return Response({
            'success': False,
            'message': 'Unable to search or save poster.',
            'error': str(error)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ==========================================
# THEATRES API
# ==========================================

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


# ==========================================
# THEATRE SELECTION API
# ==========================================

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


# ==========================================
# SHOWS API
# ==========================================

@api_view(['GET'])
def shows(request):

    theatre_id = request.query_params.get('theatre_id')
    movie_name = request.query_params.get('movie_name')
    show_date = request.query_params.get('date')

    if not theatre_id or not movie_name or not show_date:

        return Response({
            'success': False,
            'message': 'theatre_id, movie_name and date are required.'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:

        theatre = Theatre.objects.get(TheatreID=theatre_id)

    except Theatre.DoesNotExist:

        return Response({
            'success': False,
            'message': 'Theatre not found.'
        }, status=status.HTTP_404_NOT_FOUND)

    try:

        movie = Movie.objects.get(MovieName__iexact=movie_name)

    except Movie.DoesNotExist:

        return Response({
            'success': False,
            'message': 'Movie not found.'
        }, status=status.HTTP_404_NOT_FOUND)

    show_list = Show.objects.filter(
        Movie=movie,
        Screen__Theatre=theatre,
        ShowDate=show_date
    ).select_related(
        'Screen',
        'Movie'
    ).order_by('ShowTime')

    data = []

    for show in show_list:

        data.append({
            'ShowID': show.ShowID,
            'MovieID': show.Movie.MovieID,
            'MovieName': show.Movie.MovieName,
            'TheatreID': theatre.TheatreID,
            'TheatreName': theatre.TheatreName,
            'ScreenID': show.Screen.ScreenID,
            'ScreenName': show.Screen.ScreenName,
            'ShowDate': str(show.ShowDate),
            'ShowTime': show.ShowTime.strftime('%H:%M'),
            'TicketPrice': (
                str(show.TicketPrice)
                if show.TicketPrice is not None else None
            )
        })

    return Response({
        'success': True,
        'count': len(data),
        'shows': data
    }, status=status.HTTP_200_OK)


# ==========================================
# SEATS API
# ==========================================

@api_view(['GET'])
def seats(request):

    show_id = request.query_params.get('show_id')

    if not show_id:

        return Response({
            'success': False,
            'message': 'show_id is required.'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:

        show = Show.objects.select_related('Screen').get(
            ShowID=show_id
        )

    except Show.DoesNotExist:

        return Response({
            'success': False,
            'message': 'Show not found.'
        }, status=status.HTTP_404_NOT_FOUND)

    seat_list = Seat.objects.filter(
        Screen=show.Screen
    ).order_by('SeatID')

    booked_seat_ids = BookingSeat.objects.filter(
        Booking__Show=show,
        Booking__BookingStatus__in=['Confirmed', 'Booked'],
        Booking__PaymentStatus__in=[
            'Paid', 'Success', 'Successful', 'Completed'
        ]
    ).values_list('Seat_id', flat=True)

    booked_seat_ids = set(booked_seat_ids)

    data = []

    for seat in seat_list:

        data.append({
            'SeatID': seat.SeatID,
            'ScreenID': seat.Screen_id,
            'SeatNumber': seat.SeatNumber,
            'SeatType': seat.SeatType,
            'Price': (
                str(seat.Price)
                if seat.Price is not None else '0'
            ),
            'IsBooked': seat.SeatID in booked_seat_ids
        })

    return Response({
        'success': True,
        'ShowID': show.ShowID,
        'ScreenID': show.Screen.ScreenID,
        'ScreenName': show.Screen.ScreenName,
        'TotalSeats': len(data),
        'BookedSeats': len(booked_seat_ids),
        'AvailableSeats': len(data) - len(booked_seat_ids),
        'seats': data
    }, status=status.HTTP_200_OK)


# ==========================================
# CREATE BOOKING API
# ==========================================

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_booking(request):

    show_id = request.data.get('ShowID')
    seat_ids = request.data.get('seatIds')

    if not show_id or not seat_ids:

        return Response({
            'success': False,
            'message': 'ShowID and seatIds are required.'
        }, status=status.HTTP_400_BAD_REQUEST)

    if not isinstance(seat_ids, list):

        return Response({
            'success': False,
            'message': 'seatIds must be a list.'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:

        seat_ids = [int(seat_id) for seat_id in seat_ids]

        if len(seat_ids) != len(set(seat_ids)):

            return Response({
                'success': False,
                'message': 'Duplicate seats are not allowed.'
            }, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():

            show = Show.objects.select_related('Screen').get(
                ShowID=show_id
            )

            selected_seats = list(
                Seat.objects.filter(
                    SeatID__in=seat_ids,
                    Screen=show.Screen
                )
            )

            if len(selected_seats) != len(seat_ids):

                return Response({
                    'success': False,
                    'message': 'Some selected seats are invalid.'
                }, status=status.HTTP_400_BAD_REQUEST)

            ten_minutes_ago = timezone.now() - timedelta(minutes=10)

            unavailable_seats = BookingSeat.objects.filter(
                Booking__Show=show
            ).filter(
                Q(
                    Booking__BookingStatus__in=[
                        'Confirmed',
                        'Booked'
                    ],
                    Booking__PaymentStatus__in=[
                        'Paid',
                        'Success',
                        'Successful',
                        'Completed'
                    ]
                ) |
                Q(
                    Booking__BookingStatus='Pending',
                    Booking__PaymentStatus='Pending',
                    Booking__BookingDate__gte=ten_minutes_ago
                )
            ).filter(
                Seat_id__in=seat_ids
            )

            if unavailable_seats.exists():

                return Response({
                    'success': False,
                    'message': 'Some seats are already booked or temporarily reserved.'
                }, status=status.HTTP_409_CONFLICT)

            total_amount = sum(
                (seat.Price or 0 for seat in selected_seats)
            )

            booking = Booking.objects.create(
                User=request.user,
                Show=show,
                BookingDate=timezone.now(),
                TotalAmount=total_amount,
                BookingStatus='Pending',
                PaymentStatus='Pending'
            )

            booking_seats = []

            for seat in selected_seats:

                booking_seats.append(
                    BookingSeat(
                        Booking=booking,
                        Seat=seat,
                        Price=seat.Price or 0
                    )
                )

            BookingSeat.objects.bulk_create(booking_seats)

            return Response({
                'success': True,
                'message': 'Booking created successfully. Complete payment within 10 minutes.',
                'booking': {
                    'BookingID': booking.BookingID,
                    'UserID': request.user.UserID,
                    'ShowID': show.ShowID,
                    'TotalAmount': str(total_amount),
                    'BookingStatus': booking.BookingStatus,
                    'PaymentStatus': booking.PaymentStatus,
                    'Seats': [
                        {
                            'SeatID': seat.SeatID,
                            'SeatNumber': seat.SeatNumber,
                            'Price': str(seat.Price or 0)
                        }
                        for seat in selected_seats
                    ]
                }
            }, status=status.HTTP_201_CREATED)

    except Show.DoesNotExist:

        return Response({
            'success': False,
            'message': 'Show not found.'
        }, status=status.HTTP_404_NOT_FOUND)

    except (ValueError, TypeError):

        return Response({
            'success': False,
            'message': 'Invalid ShowID or SeatIDs.'
        }, status=status.HTTP_400_BAD_REQUEST)

    except Exception as e:

        return Response({
            'success': False,
            'message': 'Booking failed.',
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ==========================================
# CREATE PAYMENT API
# ==========================================

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_payment(request):

    booking_id = request.data.get('BookingID')
    payment_method = request.data.get('PaymentMethod')

    if not booking_id or not payment_method:

        return Response({
            'success': False,
            'message': 'BookingID and PaymentMethod are required.'
        }, status=status.HTTP_400_BAD_REQUEST)

    allowed_methods = [
        'UPI',
        'Credit Card',
        'Debit Card',
        'Net Banking',
        'Wallet'
    ]

    if payment_method not in allowed_methods:

        return Response({
            'success': False,
            'message': 'Invalid payment method.'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:

        with transaction.atomic():

            booking = Booking.objects.get(
                BookingID=booking_id,
                User=request.user
            )

            if booking.PaymentStatus in [
                'Paid',
                'Success',
                'Successful',
                'Completed'
            ]:

                return Response({
                    'success': False,
                    'message': 'This booking is already paid.'
                }, status=status.HTTP_400_BAD_REQUEST)

            if booking.BookingStatus != 'Pending':

                return Response({
                    'success': False,
                    'message': 'This booking is not available for payment.'
                }, status=status.HTTP_400_BAD_REQUEST)

            if not booking.BookingDate or (
                timezone.now() - booking.BookingDate
            ).total_seconds() > 600:

                booking.BookingStatus = 'Expired'
                booking.PaymentStatus = 'Expired'

                booking.save(update_fields=[
                    'BookingStatus',
                    'PaymentStatus'
                ])

                return Response({
                    'success': False,
                    'message': 'Booking expired. Please select seats again.'
                }, status=status.HTTP_400_BAD_REQUEST)

            existing_payment = Payment.objects.filter(
                Booking=booking,
                PaymentStatus='Pending'
            ).order_by('-PaymentID').first()

            if existing_payment:

                existing_payment.PaymentMethod = payment_method

                existing_payment.save(
                    update_fields=['PaymentMethod']
                )

                payment = existing_payment

            else:

                payment = Payment.objects.create(
                    Booking=booking,
                    TransactionID='DEMO-' + uuid.uuid4().hex[:12].upper(),
                    PaymentMethod=payment_method,
                    Amount=booking.TotalAmount,
                    PaymentDate=timezone.now(),
                    PaymentStatus='Pending'
                )

            return Response({
                'success': True,
                'message': 'Demo payment created successfully.',
                'payment': {
                    'PaymentID': payment.PaymentID,
                    'BookingID': booking.BookingID,
                    'TransactionID': payment.TransactionID,
                    'PaymentMethod': payment.PaymentMethod,
                    'Amount': str(payment.Amount),
                    'PaymentStatus': payment.PaymentStatus
                }
            }, status=status.HTTP_201_CREATED)

    except Booking.DoesNotExist:

        return Response({
            'success': False,
            'message': 'Booking not found.'
        }, status=status.HTTP_404_NOT_FOUND)

    except Exception as e:

        return Response({
            'success': False,
            'message': 'Unable to create payment.',
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ==========================================
# VERIFY DEMO PAYMENT API
# ==========================================

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def verify_payment(request):

    payment_id = request.data.get('PaymentID')
    demo_result = request.data.get('DemoResult')

    if not payment_id or not demo_result:

        return Response({
            'success': False,
            'message': 'PaymentID and DemoResult are required.'
        }, status=status.HTTP_400_BAD_REQUEST)

    demo_result = str(demo_result).strip().lower()

    if demo_result not in ['success', 'failed']:

        return Response({
            'success': False,
            'message': 'DemoResult must be Success or Failed.'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:

        with transaction.atomic():

            payment = Payment.objects.select_related(
                'Booking'
            ).get(
                PaymentID=payment_id,
                Booking__User=request.user
            )

            booking = payment.Booking

            if payment.PaymentStatus == 'Success':

                return Response({
                    'success': True,
                    'message': 'Payment is already successful.',
                    'PaymentID': payment.PaymentID,
                    'BookingID': booking.BookingID,
                    'PaymentStatus': payment.PaymentStatus,
                    'BookingStatus': booking.BookingStatus
                }, status=status.HTTP_200_OK)

            if payment.PaymentStatus != 'Pending':

                return Response({
                    'success': False,
                    'message': 'This payment is not pending.',
                    'PaymentStatus': payment.PaymentStatus
                }, status=status.HTTP_400_BAD_REQUEST)

            if not booking.BookingDate or (
                timezone.now() - booking.BookingDate
            ).total_seconds() > 600:

                payment.PaymentStatus = 'Expired'

                payment.save(
                    update_fields=['PaymentStatus']
                )

                booking.BookingStatus = 'Expired'
                booking.PaymentStatus = 'Expired'

                booking.save(update_fields=[
                    'BookingStatus',
                    'PaymentStatus'
                ])

                return Response({
                    'success': False,
                    'message': 'Booking expired. Please book seats again.',
                    'PaymentStatus': payment.PaymentStatus
                }, status=status.HTTP_400_BAD_REQUEST)

            payment.PaymentDate = timezone.now()

            if demo_result == 'success':

                payment.PaymentStatus = 'Success'

                booking.PaymentStatus = 'Paid'
                booking.BookingStatus = 'Confirmed'

                message = 'Demo payment successful. Booking confirmed.'

            else:

                payment.PaymentStatus = 'Failed'

                booking.PaymentStatus = 'Failed'
                booking.BookingStatus = 'Failed'

                message = 'Demo payment failed.'

            payment.save(update_fields=[
                'PaymentStatus',
                'PaymentDate'
            ])

            booking.save(update_fields=[
                'PaymentStatus',
                'BookingStatus'
            ])

            return Response({
                'success': demo_result == 'success',
                'message': message,
                'payment': {
                    'PaymentID': payment.PaymentID,
                    'BookingID': booking.BookingID,
                    'TransactionID': payment.TransactionID,
                    'PaymentMethod': payment.PaymentMethod,
                    'Amount': str(payment.Amount),
                    'PaymentStatus': payment.PaymentStatus,
                    'PaymentDate': payment.PaymentDate
                },
                'booking': {
                    'BookingID': booking.BookingID,
                    'BookingStatus': booking.BookingStatus,
                    'PaymentStatus': booking.PaymentStatus
                }
            }, status=status.HTTP_200_OK)

    except Payment.DoesNotExist:

        return Response({
            'success': False,
            'message': 'Payment not found.'
        }, status=status.HTTP_404_NOT_FOUND)

    except Exception as e:

        return Response({
            'success': False,
            'message': 'Payment verification failed.',
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ==========================================
# PAYMENT STATUS API
# ==========================================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def payment_status(request):

    payment_id = request.query_params.get('PaymentID')
    booking_id = request.query_params.get('BookingID')

    if not payment_id and not booking_id:

        return Response({
            'success': False,
            'message': 'PaymentID or BookingID is required.'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:

        payments = Payment.objects.filter(
            Booking__User=request.user
        )

        if payment_id:

            payment = payments.get(
                PaymentID=payment_id
            )

        else:

            payment = payments.filter(
                Booking__BookingID=booking_id
            ).order_by('-PaymentID').first()

            if not payment:
                raise Payment.DoesNotExist

        booking = payment.Booking

        return Response({
            'success': True,
            'payment': {
                'PaymentID': payment.PaymentID,
                'BookingID': booking.BookingID,
                'TransactionID': payment.TransactionID,
                'PaymentMethod': payment.PaymentMethod,
                'Amount': str(payment.Amount),
                'PaymentDate': payment.PaymentDate,
                'PaymentStatus': payment.PaymentStatus
            },
            'booking': {
                'BookingStatus': booking.BookingStatus,
                'PaymentStatus': booking.PaymentStatus
            }
        }, status=status.HTTP_200_OK)

    except Payment.DoesNotExist:

        return Response({
            'success': False,
            'message': 'Payment not found.'
        }, status=status.HTTP_404_NOT_FOUND)

    except Exception as e:

        return Response({
            'success': False,
            'message': 'Unable to fetch payment status.',
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ==========================================
# CREATE SECURE TICKET LINK
# ==========================================

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_ticket_link(request):

    booking_id = request.data.get('BookingID')

    if not booking_id:

        return Response({
            'success': False,
            'message': 'BookingID is required.'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:

        booking = Booking.objects.get(
            BookingID=booking_id,
            User=request.user
        )

        if (
            booking.BookingStatus != 'Confirmed'
            or booking.PaymentStatus not in [
                'Paid',
                'Success',
                'Successful',
                'Completed'
            ]
        ):

            return Response({
                'success': False,
                'message': 'Ticket is not confirmed or payment is incomplete.'
            }, status=status.HTTP_400_BAD_REQUEST)

        token = signing.dumps(
            {'BookingID': booking.BookingID},
            salt='aurevix-ticket',
            compress=True
        )

        return Response({
            'success': True,
            'message': 'Ticket link created successfully.',
            'ticketToken': token
        }, status=status.HTTP_200_OK)

    except Booking.DoesNotExist:

        return Response({
            'success': False,
            'message': 'Booking not found.'
        }, status=status.HTTP_404_NOT_FOUND)

    except Exception as e:

        return Response({
            'success': False,
            'message': 'Unable to create ticket link.',
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ==========================================
# PUBLIC TICKET API - QR SCAN
# ==========================================

@api_view(['GET'])
def public_ticket(request, token):

    try:

        ticket_data = signing.loads(
            token,
            salt='aurevix-ticket',
            max_age=60 * 60 * 24 * 30
        )

        booking_id = ticket_data.get('BookingID')

        if not booking_id:

            return Response({
                'success': False,
                'message': 'Invalid ticket link.'
            }, status=status.HTTP_400_BAD_REQUEST)

        booking = Booking.objects.select_related(
            'Show__Movie',
            'Show__Screen__Theatre'
        ).get(
            BookingID=booking_id
        )

        if (
            booking.BookingStatus != 'Confirmed'
            or booking.PaymentStatus not in [
                'Paid',
                'Success',
                'Successful',
                'Completed'
            ]
        ):

            return Response({
                'success': False,
                'message': 'This ticket is not confirmed.'
            }, status=status.HTTP_403_FORBIDDEN)

        booking_seats = BookingSeat.objects.filter(
            Booking=booking
        ).select_related('Seat')

        seat_names = [
            item.Seat.SeatNumber
            for item in booking_seats
        ]

        payment = Payment.objects.filter(
            Booking=booking,
            PaymentStatus__in=[
                'Success',
                'Paid',
                'Successful',
                'Completed'
            ]
        ).order_by('-PaymentID').first()

        show = booking.Show
        movie = show.Movie
        theatre = show.Screen.Theatre

        show_date = show.ShowDate
        show_time = show.ShowTime

        return Response({
            'success': True,
            'booking': {
                'BookingID': booking.BookingID,
                'movie': {
                    'title': movie.MovieName
                },
                'theatre': {
                    'name': theatre.TheatreName,
                    'city': theatre.City
                },
                'seats': seat_names,
                'totalAmount': str(booking.TotalAmount or 0),
                'date': show_date.strftime('%d-%m-%Y'),
                'day': show_date.strftime('%A'),
                'time': show_time.strftime('%I:%M %p'),
                'paymentMethod': (
                    payment.PaymentMethod if payment else '—'
                ),
                'BookingStatus': booking.BookingStatus,
                'PaymentStatus': booking.PaymentStatus
            }
        }, status=status.HTTP_200_OK)

    except signing.SignatureExpired:

        return Response({
            'success': False,
            'message': 'Ticket link has expired.'
        }, status=status.HTTP_410_GONE)

    except signing.BadSignature:

        return Response({
            'success': False,
            'message': 'Invalid ticket QR code.'
        }, status=status.HTTP_400_BAD_REQUEST)

    except Booking.DoesNotExist:

        return Response({
            'success': False,
            'message': 'Ticket booking not found.'
        }, status=status.HTTP_404_NOT_FOUND)

    except Exception as e:

        return Response({
            'success': False,
            'message': 'Unable to open ticket.',
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
