
from django.http import JsonResponse
from django.contrib.auth.hashers import check_password
from django.utils import timezone
from datetime import timedelta
import uuid

from django.db import transaction
from django.db.models import Q

from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated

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
# HOME API
# ==========================================

def home(request):
    return JsonResponse({
        'message': 'AURAVIX API is working!'
    })


# ==========================================
# REGISTER API
# ==========================================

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


# ==========================================
# LOGIN API WITH JWT TOKEN
# ==========================================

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


# ==========================================
# PROTECTED PROFILE API
# ==========================================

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
    ).select_related('Screen', 'Movie').order_by('ShowTime')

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
            'TicketPrice': str(show.TicketPrice)
                if show.TicketPrice is not None else None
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
            'Price': str(seat.Price)
                if seat.Price is not None else '0',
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
                        'Confirmed', 'Booked'
                    ],
                    Booking__PaymentStatus__in=[
                        'Paid', 'Success', 'Successful', 'Completed'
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
                'Paid', 'Success', 'Successful', 'Completed'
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
                existing_payment.save(update_fields=['PaymentMethod'])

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
                payment.save(update_fields=['PaymentStatus'])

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
