
from django.db import models


# USER MODEL
class User(models.Model):
    UserID = models.AutoField(primary_key=True)
    FullName = models.CharField(max_length=100)
    Email = models.CharField(max_length=100)
    Password = models.CharField(max_length=255)
    Phone = models.CharField(max_length=15)
    Role = models.CharField(max_length=20, default='User')

    class Meta:
        db_table = 'Users'
        managed = False

    @property
    def is_authenticated(self):
        return True

    @property
    def is_anonymous(self):
        return False

    def __str__(self):
        return self.FullName


# THEATRE MODEL
class Theatre(models.Model):
    TheatreID = models.AutoField(primary_key=True)
    TheatreName = models.CharField(max_length=100)
    City = models.CharField(max_length=100)
    Address = models.CharField(max_length=255)
    Phone = models.CharField(max_length=15)

    class Meta:
        db_table = 'Theatres'
        managed = False

    def __str__(self):
        return self.TheatreName


# THEATRE SELECTION MODEL
class TheatreSelection(models.Model):
    SelectionID = models.AutoField(primary_key=True)

    User = models.ForeignKey(
        User,
        on_delete=models.DO_NOTHING,
        db_column='UserID'
    )

    Theatre = models.ForeignKey(
        Theatre,
        on_delete=models.DO_NOTHING,
        db_column='TheatreID'
    )

    MovieName = models.CharField(max_length=200)
    SelectedAt = models.DateTimeField()

    class Meta:
        db_table = 'TheatreSelection'
        managed = False

    def __str__(self):
        return self.MovieName


# MOVIE MODEL
class Movie(models.Model):
    MovieID = models.AutoField(primary_key=True)
    MovieName = models.CharField(max_length=150)
    Genre = models.CharField(max_length=100, null=True, blank=True)
    Language = models.CharField(max_length=50, null=True, blank=True)
    Duration = models.IntegerField(null=True, blank=True)
    ReleaseDate = models.DateField(null=True, blank=True)
    Description = models.TextField(null=True, blank=True)
    Poster = models.CharField(max_length=255, null=True, blank=True)
    Category = models.CharField(max_length=50, null=True, blank=True)

    class Meta:
        db_table = 'Movies'
        managed = False

    def __str__(self):
        return self.MovieName


# SCREEN MODEL
class Screen(models.Model):
    ScreenID = models.AutoField(primary_key=True)

    Theatre = models.ForeignKey(
        Theatre,
        on_delete=models.DO_NOTHING,
        db_column='TheatreID'
    )

    ScreenName = models.CharField(max_length=100, null=True)
    TotalSeats = models.IntegerField(null=True)

    class Meta:
        db_table = 'Screens'
        managed = False

    def __str__(self):
        return self.ScreenName or str(self.ScreenID)


# SHOW MODEL
class Show(models.Model):
    ShowID = models.AutoField(primary_key=True)

    Movie = models.ForeignKey(
        Movie,
        on_delete=models.DO_NOTHING,
        db_column='MovieID'
    )

    Screen = models.ForeignKey(
        Screen,
        on_delete=models.DO_NOTHING,
        db_column='ScreenID'
    )

    ShowDate = models.DateField()
    ShowTime = models.TimeField()
    TicketPrice = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True
    )

    class Meta:
        db_table = 'Shows'
        managed = False

    def __str__(self):
        return f"{self.Movie.MovieName} - {self.ShowDate} {self.ShowTime}"


# SEAT MODEL
class Seat(models.Model):
    SeatID = models.AutoField(primary_key=True)

    Screen = models.ForeignKey(
        Screen,
        on_delete=models.DO_NOTHING,
        db_column='ScreenID'
    )

    SeatNumber = models.CharField(max_length=10, null=True)
    SeatType = models.CharField(max_length=50, null=True)
    Price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True
    )

    class Meta:
        db_table = 'Seats'
        managed = False

    def __str__(self):
        return self.SeatNumber or str(self.SeatID)


# BOOKING MODEL
class Booking(models.Model):
    BookingID = models.AutoField(primary_key=True)

    User = models.ForeignKey(
        User,
        on_delete=models.DO_NOTHING,
        db_column='UserID'
    )

    Show = models.ForeignKey(
        Show,
        on_delete=models.DO_NOTHING,
        db_column='ShowID'
    )

    BookingDate = models.DateTimeField(null=True)
    TotalAmount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True
    )
    BookingStatus = models.CharField(max_length=50, null=True)
    PaymentStatus = models.CharField(max_length=50, null=True)

    class Meta:
        db_table = 'Bookings'
        managed = False

    def __str__(self):
        return str(self.BookingID)


# BOOKING SEAT MODEL
class BookingSeat(models.Model):
    BookingSeatID = models.AutoField(primary_key=True)

    Booking = models.ForeignKey(
        Booking,
        on_delete=models.DO_NOTHING,
        db_column='BookingID'
    )

    Seat = models.ForeignKey(
        Seat,
        on_delete=models.DO_NOTHING,
        db_column='SeatID'
    )

    Price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True
    )

    class Meta:
        db_table = 'BookingSeats'
        managed = False

    def __str__(self):
        return str(self.BookingSeatID)


# PAYMENT MODEL
class Payment(models.Model):
    PaymentID = models.AutoField(primary_key=True)

    Booking = models.ForeignKey(
        Booking,
        on_delete=models.DO_NOTHING,
        db_column='BookingID'
    )

    TransactionID = models.CharField(max_length=255, null=True)
    PaymentMethod = models.CharField(max_length=100, null=True)
    Amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True
    )
    PaymentDate = models.DateTimeField(null=True)
    PaymentStatus = models.CharField(max_length=50, null=True)

    class Meta:
        db_table = 'Payments'
        managed = False

    def __str__(self):
        return str(self.PaymentID)
