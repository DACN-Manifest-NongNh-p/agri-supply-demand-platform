"""Tests for app/localdata, to write once the Spring business API exists. The API is replaced by a fake.

TODO:
- only the user's own records come back, and a role cannot ask for a kind it has no access to
- filters (product, status, dates) reach the API as its parameters
- rows are cut to the fields needed and to a fixed number, so the prompt stays small
- an API error is reported as an error, not as "no records"
"""
