
from rest_framework import serializers
from django.contrib.auth.hashers import make_password
from .models import User


class RegisterSerializer(serializers.ModelSerializer):

    class Meta:
        model = User
        fields = ['FullName', 'Email', 'Password', 'Phone']
        extra_kwargs = {
            'Password': {'write_only': True}
        }

    def validate_Email(self, value):
        if User.objects.filter(Email__iexact=value).exists():
            raise serializers.ValidationError(
                "Email already registered."
            )
        return value

    def create(self, validated_data):
        validated_data['Password'] = make_password(
            validated_data['Password']
        )

        return User.objects.create(**validated_data)
