# ApplyOS Backend

## Setup
pip install -r requirements.txt

## Add your API key
Edit .env and add your TinyFish API key:
TINYFISH_API_KEY=your_key_here

## Run
uvicorn main:app --reload --port 8000

## Test
Visit http://localhost:8000/docs for API documentation
