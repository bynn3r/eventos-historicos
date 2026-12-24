FROM public.ecr.aws/lambda/nodejs:22
ENV HOME=/tmp
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY temas.json ./
COPY src ./src
CMD ["src/index.handler"]
