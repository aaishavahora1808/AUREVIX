from django.db import models


# USER MODEL
class User(models.Model):
    UserID = models.AutoField(primary_key=True)
    FullName = models.CharField(max_length=100)
    Email = models.CharField(max_length=100)
    Password = models.CharField(max_length=255)
    Phone = models.CharField(max_length=15)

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