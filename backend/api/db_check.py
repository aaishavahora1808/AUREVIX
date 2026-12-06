
from django.db import connection
from django.http import JsonResponse


def database_check(request):
    try:
        tables = set(connection.introspection.table_names())

        applied_migrations = []

        if "django_migrations" in tables:
            with connection.cursor() as cursor:
                cursor.execute(
                    "SELECT name FROM django_migrations "
                    "WHERE app = %s ORDER BY name",
                    ["api"]
                )
                applied_migrations = [
                    row[0] for row in cursor.fetchall()
                ]

        expected_tables = [
            "Users",
            "Theatres",
            "TheatreSelection",
            "Movies",
            "Screens",
            "Shows",
            "Seats",
            "Bookings",
            "BookingSeats",
            "Payments",
        ]

        return JsonResponse({
            "success": True,
            "database": connection.vendor,
            "api_migrations_applied": applied_migrations,
            "tables": {
                table: table in tables
                for table in expected_tables
            }
        })

    except Exception as error:
        return JsonResponse({
            "success": False,
            "error": str(error)
        }, status=500)
