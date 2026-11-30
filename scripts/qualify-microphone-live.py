#!/usr/bin/env python3
"""Compatibility entry point for the maintained native microphone qualifier."""
from pathlib import Path
import runpy

runpy.run_path(str(Path(__file__).with_name("qualify-native-microphone-live.py")), run_name="__main__")
