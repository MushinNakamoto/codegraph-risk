package main

import (
	"fmt"
	"net/http"
	
	"fixtures/go-basic/utils"
)

func main() {
	fmt.Println("Starting server...")
	utils.Helper()
	
	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, "Hello, World!")
	})
	
	http.ListenAndServe(":8080", nil)
}

func ExportedFunction() {
	fmt.Println("I am exported")
}

func internalFunction() {
	fmt.Println("I am internal")
}

