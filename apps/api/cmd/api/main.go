package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"time"

	"vero/internal/ai"
	"vero/internal/auth"
	"vero/internal/httpapi"
	"vero/internal/imagekit"
	"vero/internal/objectstorage"
	"vero/internal/postgres"
	"vero/internal/resetmail"
)

func main() {
	ctx, cancel := context.WithTimeout(context.Background(), 12*time.Second)
	defer cancel()
	conn := os.Getenv("DATABASE_URL")
	if conn == "" {
		log.Fatal("DATABASE_URL is required")
	}
	photoObjects, err := objectstorage.FromEnv()
	if err != nil {
		log.Fatal(err)
	}
	photoDelivery, err := imagekit.FromEnv()
	if err != nil {
		log.Fatal(err)
	}
	db, err := postgres.Open(ctx, conn, photoObjects)
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()
	if err = db.ApplySchema(ctx); err != nil {
		log.Fatal(err)
	}
	if photoObjects != nil {
		workerCtx, stopWorker := context.WithCancel(context.Background())
		defer stopWorker()
		go db.RunPhotoCleanup(workerCtx)
	}
	accounts := auth.Service{Store: db, Mailer: resetmail.FromEnv()}
	addr := os.Getenv("VERO_ADDR")
	if addr == "" {
		addr = "127.0.0.1:8771"
	}
	web := os.Getenv("VERO_WEB_DIR")
	mux := httpapi.New(db, accounts, ai.FromEnv(), photoDelivery, os.Getenv("VERO_SECURE_COOKIE") == "true", web)
	log.Printf("Vero listening on http://%s", addr)
	log.Fatal((&http.Server{Addr: addr, Handler: mux, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 35 * time.Second, IdleTimeout: 70 * time.Second}).ListenAndServe())
}
