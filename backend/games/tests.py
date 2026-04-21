from asgiref.sync import async_to_sync
from django.test import SimpleTestCase

from .consumers import CrashConsumer


class TestCrashConsumerDisconnect(SimpleTestCase):
	def test_disconnect_without_group_name_does_not_crash(self):
		consumer = CrashConsumer()
		async_to_sync(consumer.disconnect)(1000)
