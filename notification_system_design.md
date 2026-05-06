# Notification System Design

## Overview
This is my design for the Campus Notification System. It handles getting notifications from the external API, sorting them by priority, and doing a mass send to a lot of users without blocking the server.

## Data Schema
I used Mongoose for MongoDB. The schema has:
- notificationId (String)
- type (String) - Can be Event, Result, or Placement
- message (String)
- timestamp (Date)
- studentId (String) - this is optional
- isRead (Boolean) - defaults to false

### Database Indexes
To make things faster I added two indexes:
1. Compound index for student feed: `{ studentId: 1, isRead: 1, createdAt: -1 }`. This makes it super fast to find unread notifications for a specific student.
2. Priority index: `{ type: 1, timestamp: -1 }`.

## API Endpoints

### 1. GET /api/notifications/all
This endpoint fetches data from the evaluation service first, then saves it to MongoDB using a bulk write operation. I used `updateOne` with `upsert` so it doesn't create duplicate notifications if they already exist.
It returns paginated data (using limit and skip) and allows filtering by studentId or isRead status.

### 2. GET /api/notifications/priority
This gets the top 10 most important notifications.
I assigned weights to the types:
- Placement gets weight 3
- Result gets weight 2
- Event gets weight 1

I used a MongoDB aggregate pipeline to calculate these weights and sort the results by weight first, then by timestamp.

### 3. POST /api/notifications/mass-send
This simulates sending an alert to 50,000 students.
Since Node is single threaded, doing this synchronously would crash the server or block other requests. So I implemented it using asynchronous batch processing.
It immediately returns a 202 Accepted response with a job ID, and then it loops through the 50,000 users in chunks of 1,000 in the background. I put a small timeout to simulate the network delay.

## Logging
I created a separate `logging_middleware` package. It has a Log function that sends data back to the test server using Axios. 
I added this throughout my code so I can see what's happening (like when a fetch fails or when a mass send batch finishes). I used different levels like info, warn, error, and fatal depending on the situation.
