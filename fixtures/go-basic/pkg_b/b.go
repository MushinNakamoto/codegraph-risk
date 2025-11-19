package pkg_b

import (
	"fmt"
	"fixtures/go-basic/pkg_a"
)

func DoSomething() {
	fmt.Println("I am B")
	// Calling A to create cycle
	pkg_a.CallB()
}

