FROM node:24-slim
WORKDIR /app
# Skips a large download that is only for NVIDIA cards.
ENV ONNXRUNTIME_NODE_INSTALL_CUDA=skip NODE_ENV=production HOST=0.0.0.0 MODEL_DIR=/models
COPY voice/package.json voice/package-lock.json ./
RUN npm ci --omit=dev
COPY voice/*.mjs ./
# The voice model (about 330 MB) is downloaded into this volume on the first start.
RUN mkdir /models && chown node /models
VOLUME /models
USER node
HEALTHCHECK --interval=15s --start-period=20m CMD node -e "fetch('http://127.0.0.1:8880/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "server.mjs"]
