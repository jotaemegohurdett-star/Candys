#!/bin/sh
set -eu

# Vercel runs this from the API project's root directory.
cd ..
exec sh scripts/build-vercel.sh
