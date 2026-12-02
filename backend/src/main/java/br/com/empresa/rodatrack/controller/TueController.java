package br.com.empresa.rodatrack.controller;

import br.com.empresa.rodatrack.tue.Tue;
import br.com.empresa.rodatrack.tue.TueRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tues")
public class TueController {

    private final TueRepository repository;

    public TueController(TueRepository repository) {
        this.repository = repository;
    }

    @PostMapping
    public ResponseEntity<Tue> criar(@Valid @RequestBody Tue tue) {
        Tue salvo = repository.save(tue);
        return ResponseEntity.status(HttpStatus.CREATED).body(salvo);
    }
}
