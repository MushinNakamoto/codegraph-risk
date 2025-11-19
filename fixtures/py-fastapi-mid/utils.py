# fixtures/py-fastapi-mid/utils.py

def some_io_call():
    # This is a placeholder for a call that would be detected as I/O
    # For now, its presence in a file with I/O is what matters.
    with open('/dev/null', 'r') as f:
        f.read()
    return True
