"""ProcessPoolExecutor, also where a sandbox doesn't let Python ask how many semaphores there may be. They work there."""
import concurrent.futures.process as process
import os
from concurrent.futures import ProcessPoolExecutor

try:
    os.sysconf("SC_SEM_NSEMS_MAX")
except PermissionError:
    process._check_system_limits = lambda: None
