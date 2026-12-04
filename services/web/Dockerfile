FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
# NEXT_PUBLIC_* vars are inlined into the client bundle at `next build`
# time, not read at container start — so they must be declared as build
# ARGs here. Render auto-forwards any env var matching an ARG name of
# the same spelling as a build argument (see render.yaml).
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_ANALYTICS_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_PUBLIC_ANALYTICS_URL=${NEXT_PUBLIC_ANALYTICS_URL}
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
