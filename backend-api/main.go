package main

import (
	"net/http"
	"fmt"
	"time"
	"math/rand"
	"backend-api/config"

	"github.com/gin-gonic/gin"
	"github.com/prometheus/client_golang/prometheus/promhttp"
)

func main() {
	// connect DB
	config.ConnectDB()

	r := gin.Default()

	r.GET("/metrics", gin.WrapH(promhttp.Handler()))

	r.GET("/", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"message": "API running",
		})
	})

	r.GET("/test-db", func(c *gin.Context) {
		var count int
		err := config.DB.QueryRow("SELECT COUNT(*) FROM users").Scan(&count)
		if err != nil {
			c.JSON(500, gin.H{"error": err.Error()})
			return
		}
		c.JSON(200, gin.H{
			"total_users": count,
		})
	})

	r.POST("/login", func(c *gin.Context) {
		var input struct {
			Username string `json:"username"`
			Password string `json:"password"`
		}

		if err := c.ShouldBindJSON(&input); err != nil {
			c.JSON(400, gin.H{"error": "invalid JSON"})
			return
		}

		var userID string
		err := config.DB.QueryRow(`
			SELECT user_id FROM users 
			WHERE username = $1 
			AND password_hash = md5($2)
		`, input.Username, input.Password).Scan(&userID)

		if err != nil {
			c.JSON(401, gin.H{"error": "invalid credentials"})
			return
		}

		c.JSON(200, gin.H{
			"status": "ok",
			"token":  "dummy-token-" + userID,
		})
	})

	r.GET("/accounts/:id", func(c *gin.Context) {
		id := c.Param("id")

		var balance float64
		err := config.DB.QueryRow(`
			SELECT balance 
			FROM accounts 
			WHERE account_id = $1
		`, id).Scan(&balance)

		if err != nil {
			c.JSON(404, gin.H{"error": "account not found"})
			return
		}

		c.JSON(200, gin.H{
			"account_id": id,
			"balance":    balance,
		})
	})

	r.GET("/transactions", func(c *gin.Context) {
		accountID := c.Query("account_id")

		rows, err := config.DB.Query(`
			SELECT transaction_id, amount, transaction_type, status, created_at
			FROM transactions
			WHERE from_account_id = $1 OR to_account_id = $1
			ORDER BY created_at DESC
			LIMIT 50
		`, accountID)

		if err != nil {
			c.JSON(500, gin.H{"error": err.Error()})
			return
		}
		defer rows.Close()

		var results []gin.H

		for rows.Next() {
			var id, tType, status string
			var amount float64
			var createdAt string

			err := rows.Scan(&id, &amount, &tType, &status, &createdAt)
			if err != nil {
				continue
			}

			results = append(results, gin.H{
				"transaction_id": id,
				"amount":         amount,
				"type":           tType,
				"status":         status,
				"created_at":     createdAt,
			})
		}

		c.JSON(200, results)
	})

	r.POST("/transactions", func(c *gin.Context) {
		var input struct {
			FromAccount string  `json:"from_account_id"`
			ToAccount   string  `json:"to_account_id"`
			Amount      float64 `json:"amount"`
		}

		if err := c.ShouldBindJSON(&input); err != nil {
			c.JSON(400, gin.H{"error": "invalid JSON"})
			return
		}

		tx, err := config.DB.Begin()
		if err != nil {
			c.JSON(500, gin.H{"error": "failed to start transaction"})
			return
		}

		// kurangi saldo sender
		_, err = tx.Exec(`
			UPDATE accounts 
			SET balance = balance - $1 
			WHERE account_id = $2
		`, input.Amount, input.FromAccount)

		if err != nil {
			tx.Rollback()
			c.JSON(500, gin.H{"error": err.Error()})
			return
		}

		// tambah saldo receiver
		_, err = tx.Exec(`
			UPDATE accounts 
			SET balance = balance + $1 
			WHERE account_id = $2
		`, input.Amount, input.ToAccount)

		if err != nil {
			tx.Rollback()
			c.JSON(500, gin.H{"error": err.Error()})
			return
		}

		// insert transaksi dengan reference unik
		ref := fmt.Sprintf("REF-%d-%d", time.Now().UnixNano(), rand.Intn(999999))

		_, err = tx.Exec(`
			INSERT INTO transactions 
			(reference_number, from_account_id, to_account_id, amount, transaction_type, status)
			VALUES ($1, $2, $3, $4, $5, $6)
		`,
			ref,
			input.FromAccount,
			input.ToAccount,
			input.Amount,
			"TRANSFER",
			"SUCCESS",
		)

		if err != nil {
			tx.Rollback()
			c.JSON(500, gin.H{"error": err.Error()})
			return
		}

		tx.Commit()

		c.JSON(200, gin.H{
			"message": "transaction success",
		})
	})

	r.Run(":8080")
}