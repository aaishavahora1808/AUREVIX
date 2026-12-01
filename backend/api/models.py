
from django.db import models


class User(models.Model):
    UserID = models.AutoField(primary_key=True)
    FullName = models.CharField(max_length=100)
    Email = models.CharField(max_length=100)
    Password = models.CharField(max_length=255)
    Phone = models.CharField(max_length=15)

    class Meta:
        db_table = 'Users'
        managed = False

    def __str__(self):
        return self.FullName
